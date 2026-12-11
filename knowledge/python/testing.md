# Python Testing Patterns

## Objetivo
Documentar padrões de teste em Python como implementados em projetos open-source reais (pytest, requests, FastAPI/Starlette), para aplicar no MakaiCode — testar batch_compile.py, parsing de scene.json, subprocess do motor C++, CLI.

## Conceitos-chave
- **FixtureDef** (pytest): classe que armazena definição de fixture — função fábrica, scope, params, cache (`cached_result`), finalizers.
- **Yield fixture** (pytest): fixture que usa `yield` em vez de `return` — o código após o yield é o teardown. Implementado via `call_fixture_func()` que detecta generator e adiciona `_teardown_yield_fixture` como finalizer.
- **SubRequest** (pytest): request de fixture que caminha pela cadeia de override (conftest → module → class → function) via `_iter_chain()`.
- **capsys** (pytest): fixture built-in que redireciona `sys.stdout`/`sys.stderr` via `SysCapture` que faz `setattr(sys, name, tmpfile)`.
- **monkeypatch** (pytest): fixture built-in que grava pilhas de `_setattr` e `_setitem` para undo automático em `mpatch.undo()`.
- **tmp_path** (pytest): fixture built-in que cria diretório temporário único por teste.
- **@pytest.mark.parametrize**: executa mesmo teste com múltiplos inputs. Suporta `pytest.param(..., marks=...)` para skip condicional.
- **pytest.raises**: context manager para verificar exceção levantada.
- **TestClient** (Starlette/FastAPI): wrapper ASGI que implementa `httpx.Client` e chama a ASGI app diretamente sem HTTP real.

## Como funciona

### pytest — FixtureDef (fixtures.py:420)
```python
class FixtureDef(Generic[FixtureValue]):
    def __init__(self, config, baseid, argname, func, scope, params, ids, *, node=NOTSET):
        self.func = func
        self.argname = argname
        self.params = params
        self._scope = scope or Scope.Function
        self.cached_result: _FixtureCachedResult | None = None
        self._finalizers: list[Callable[[], object]] = []

    def execute(self, request: SubRequest) -> FixtureValue:
        if self.cached_result is not None:
            # Cache hit — retorna resultado anterior (mesmo que seja exceção)
            request_cache_key = self.cache_key(request)
            if request_cache_key == self.cached_result[1]:
                if self.cached_result[2] is not None:
                    exc, exc_tb = self.cached_result[2]
                    raise exc.with_traceback(exc_tb)
                return self.cached_result[0]
            self.finish(request)
        # Roda via hook pytest_fixture_setup
        return ihook.pytest_fixture_setup(fixturedef=self, request=request)
```

### pytest — yield fixture (fixtures.py:390)
```python
def call_fixture_func(fixturefunc, request, kwargs) -> FixtureValue:
    if inspect.isgeneratorfunction(fixturefunc):
        generator = fixturefunc(**kwargs)
        try:
            fixture_result = next(generator)
        except StopIteration:
            raise ValueError(f"{request.fixturename} did not yield any value")
        finalizer = functools.partial(_teardown_yield_fixture, fixturefunc, generator)
        request.addfinalizer(finalizer)
    else:
        fixture_result = fixturefunc(**kwargs)
    return fixture_result
```

### pytest — capsys fixture (capture.py:767)
```python
@fixture
def capsys(request: SubRequest) -> Generator[CaptureFixture[str]]:
    capman: CaptureManager = request.config.pluginmanager.getplugin("capturemanager")
    capture_fixture = CaptureFixture(SysCapture, request)
    capman.set_fixture(capture_fixture)
    capture_fixture._start()
    yield capture_fixture
    capture_fixture.close()
    capman.unset_fixture()
```

`SysCapture` faz `setattr(sys, self.name, self.tmpfile)` para redirecionar:
```python
# capture.py:249
class SysCaptureBase(CaptureBase):
    def start(self) -> None:
        setattr(sys, self.name, self.tmpfile)
        self._state = "started"

    def suspend(self) -> None:
        setattr(sys, self.name, self._old)
        self._state = "suspended"
```

### pytest — monkeypatch fixture (monkeypatch.py:81)
```python
@fixture
def monkeypatch() -> Generator[MonkeyPatch]:
    mpatch = MonkeyPatch()
    yield mpatch
    mpatch.undo()

class MonkeyPatch:
    def setattr(self, target, name, value=NOTSET, raising=True):
        oldval = getattr(target, name, NOTSET)
        setattr(target, name, value)
        self._setattr.append((target, name, oldval))

    def setenv(self, name, value, prepend=None):
        if prepend and name in os.environ:
            value = value + prepend + os.environ[name]
        self.setitem(os.environ, name, value)

    def undo(self):
        for obj, name, value in reversed(self._setattr):
            if value is not NOTSET:
                setattr(obj, name, value)
            else:
                delattr(obj, name)
        self._setattr[:] = []
```

### requests — parametrize + pytest.raises (test_requests.py:60)
```python
class TestRequests:
    @pytest.mark.parametrize(
        "exception, url",
        (
            (MissingSchema, "hiwpefhipowhefopw"),
            (InvalidSchema, "localhost:3128"),
            (InvalidURL, "http://"),
            (InvalidURL, "http://*example.com"),
        ),
    )
    def test_invalid_url(self, exception, url):
        with pytest.raises(exception):
            requests.get(url)

    @pytest.mark.parametrize("method", ("GET", "HEAD"))
    def test_no_content_length(self, httpbin, method):
        req = requests.Request(method, httpbin(method.lower())).prepare()
        assert "Content-Length" not in req.headers
```

### requests — mock.patch + parametrize (test_requests.py:617)
```python
@pytest.mark.parametrize(
    "env, expected",
    (
        ({}, True),
        ({"REQUESTS_CA_BUNDLE": "/some/path"}, "/some/path"),
        ({"REQUESTS_CA_BUNDLE": ""}, True),
    ),
)
def test_env_cert_bundles(self, httpbin, env, expected):
    s = requests.Session()
    with mock.patch("os.environ", env):
        settings = s.merge_environment_settings(
            url=httpbin("get"), proxies={}, stream=False, verify=True, cert=None
        )
    assert settings["verify"] == expected
```

### requests — tmp_path + monkeypatch (test_utils.py:166)
```python
def test_works(self, tmp_path, monkeypatch):
    netrc_path = tmp_path / ".netrc"
    monkeypatch.setenv("NETRC", str(netrc_path))
    with open(netrc_path, "w") as f:
        f.write("machine example.com login aaaa password bbbb\n")
    auth = get_netrc_auth("http://example.com/thing")
    assert auth == ("aaaa", "bbbb")
```

### requests — fixture autouse com params (test_utils.py:244)
```python
class TestGetEnvironProxies:
    @pytest.fixture(autouse=True, params=["no_proxy", "NO_PROXY"])
    def no_proxy(self, request, monkeypatch):
        monkeypatch.setenv(
            request.param,
            "192.168.0.0/24,127.0.0.1,localhost.localdomain,172.16.1.1",
        )

    @pytest.mark.parametrize("url", (
        "http://192.168.0.1:5000/",
        "http://192.168.0.1/",
    ))
    def test_bypass(self, url):
        assert get_environ_proxies(url, no_proxy=None) == {}
```

### FastAPI — TestClient (starlette/testclient.py:320)
```python
class TestClient(httpx.Client):
    __test__ = False

    def __init__(self, app: ASGIApp, base_url="http://testserver", ...):
        transport = _TestClientTransport(self.app, ...)
        super().__init__(base_url=base_url, transport=transport, ...)
```

`_TestClientTransport` chama a ASGI app diretamente sem socket:
```python
class _TestClientTransport(httpx.BaseTransport):
    def handle_request(self, request: httpx.Request) -> httpx.Response:
        scope = {
            "type": "http",
            "method": request.method,
            "path": unquote(path),
            "headers": headers,
        }
        portal.call(self.app, scope, receive, send)
        return httpx.Response(**raw_kwargs, request=request)
```

## Ideias reutilizáveis para MakaiCode

- **tmp_path + monkeypatch**: criar scene.json temporário para testar carregamento de wallpapers sem sujar o disco real.
- **@pytest.mark.parametrize**: testar batch_compile.py com todos os 486 shaders WE em um único teste parametrizado.
- **mock.patch("subprocess.run")**: simular o motor C++ em testes unitários sem precisar compilar o motor.
- **capsys**: verificar output do CLI MakaiCode (mensagens de erro, progresso, resumo de compilação).
- **FixtureDef pattern**: cache de fixture `motor_binary` com `scope="session"` — compilar motor uma vez por sessão de teste.
- **autouse fixture com params**: testar batch_compile com e sem flag `--verbose` via `autouse=True, params=["--verbose", ""]`.
- **pytest.raises**: verificar que `SceneError` é levantada para JSON inválido.

## O que NÃO se aplica

- **NÃO substitui testes Rust**: motor MakaiCode em Rust tem `cargo test` — testes Python cobrem scripts Python e integração via subprocess.
- **NÃO usar unittest sobre pytest**: pytest é padrão Python moderno. unittest é mais verboso e tem fixtures inferiores.
- **NÃO testar UI Electron**: UI Electron usa Vitest/Testing Library, não pytest.
