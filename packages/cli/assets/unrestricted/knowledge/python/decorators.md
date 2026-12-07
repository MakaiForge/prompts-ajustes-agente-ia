# Python Decorator Patterns

## Objetivo
Documentar padrões de decorators em Python como implementados em projetos open-source reais (FastAPI, Flask, Click, CPython functools), para aplicar no MakaiCode — decorators de rota, CLI, registro, cache, validação.

## Conceitos-chave
- **Decorator registry** (FastAPI/Flask): decorator que registra a função em algum lugar sem modificá-la. `return func` — a função original continua intacta.
- **Decorator replacement** (Click): decorator que substitui a função por outro objeto (ex: `Command`). `return Command(callback=func)`.
- **Param accumulation** (Click): decorators empilhados que acumulam metadados em atributos da função (`__click_params__`) e um decorator final os coleta.
- **Decorator factory** (Click/CPython lru_cache): suporta `@decorator` e `@decorator(args)` — detecta se primeiro arg é callable.
- **Descriptor caching** (cached_property): usa `__get__` do protocolo de descritor para computar lazy e cachear em `instance.__dict__`.
- **`functools.update_wrapper`**: copia `__name__`, `__doc__`, `__module__`, `__dict__`, `__wrapped__` da função original. Usado em todos os projetos.
- **`@setupmethod` (Flask)**: wrapper que checa estado antes de executar o decorator.

## Como funciona

### FastAPI — decorator registry (routing.py:2833)
```python
def route(
    self,
    path: str,
    methods: Collection[str] | None = None,
    name: str | None = None,
    include_in_schema: bool = True,
) -> Callable[[DecoratedCallable], DecoratedCallable]:
    def decorator(func: DecoratedCallable) -> DecoratedCallable:
        self.add_route(
            path, func, methods=methods, name=name,
            include_in_schema=include_in_schema,
        )
        return func  # função original NÃO é modificada
    return decorator
```

### FastAPI — get/post/put/delete (routing.py:2878)
```python
def get(self, path, *, ...):
    return self.api_route(path=path, methods=["GET"], ...)

def post(self, path, *, ...):
    return self.api_route(path=path, methods=["POST"], ...)

def put(self, path, *, ...):
    return self.api_route(path=path, methods=["PUT"], ...)

def delete(self, path, *, ...):
    return self.api_route(path=path, methods=["DELETE"], ...)
```

### Flask — route + setupmethod guard (scaffold.py:250)
```python
@setupmethod
def route(self, rule: str, **options: t.Any) -> t.Callable[[T_route], T_route]:
    def decorator(f: T_route) -> T_route:
        endpoint = options.pop("endpoint", None)
        self.add_url_rule(rule, endpoint, f, **options)
        return f
    return decorator

@setupmethod
def before_request(self, f: T_before_request) -> T_before_request:
    self.before_request_funcs.setdefault(None, []).append(f)
    return f
```

### Flask — setupmethod wrapper (scaffold.py:120)
```python
def setupmethod(f: F) -> F:
    f_name = f.__name__
    def wrapper_func(self: Scaffold, *args, **kwargs):
        self._check_setup_finished(f_name)
        return f(self, *args, **kwargs)
    return t.cast(F, update_wrapper(wrapper_func, f))
```

### Click — command + option param accumulation (decorators.py:114)
```python
def command(name=None, cls=None, **attrs):
    func: t.Callable | None = None
    if callable(name):                # @command sem parênteses
        func = name
        name = None
    if cls is None:
        cls = Command

    def decorator(f):
        if isinstance(f, Command):
            raise TypeError("Converted a callback into a command twice.")
        attr_params = attrs.pop("params", None)
        params = attr_params if attr_params is not None else []
        try:
            decorator_params = f.__click_params__  # coleta options acumulados
        except AttributeError:
            pass
        else:
            del f.__click_params__
            params.extend(reversed(decorator_params))
        if attrs.get("help") is None:
            attrs["help"] = f.__doc__
        cmd_name = name or f.__name__.lower().replace("_", "-")
        cmd = cls(name=cmd_name, callback=f, params=params, **attrs)
        cmd.__doc__ = f.__doc__
        return cmd  # substitui função pelo Command

    if func is not None:
        return decorator(func)    # @command
    return decorator              # @command()
```

### Click — option (decorators.py:195)
```python
def option(*param_decls, cls=None, **attrs):
    if cls is None:
        cls = Option
    def decorator(f):
        _param_memo(f, cls(param_decls, **attrs))
        return f
    return decorator

def _param_memo(f, param):
    if isinstance(f, Command):
        f.params.append(param)
    else:
        if not hasattr(f, "__click_params__"):
            f.__click_params__ = []
        f.__click_params__.append(param)
```

### CPython — update_wrapper e wraps (functools.py:65)
```python
WRAPPER_ASSIGNMENTS = ('__module__', '__name__', '__qualname__', '__doc__',
                       '__annotate__', '__type_params__')
WRAPPER_UPDATES = ('__dict__',)

def update_wrapper(wrapper, wrapped, assigned=WRAPPER_ASSIGNMENTS, updated=WRAPPER_UPDATES):
    for attr in assigned:
        try:
            value = getattr(wrapped, attr)
        except AttributeError:
            pass
        else:
            setattr(wrapper, attr, value)
    for attr in updated:
        getattr(wrapper, attr).update(getattr(wrapped, attr, {}))
    wrapper.__wrapped__ = wrapped
    return wrapper

def wraps(wrapped, assigned=WRAPPER_ASSIGNMENTS, updated=WRAPPER_UPDATES):
    return partial(update_wrapper, wrapped=wrapped, assigned=assigned, updated=updated)
```

### CPython — lru_cache (functools.py:282)
```python
def lru_cache(maxsize=128, typed=False):
    if isinstance(maxsize, int):
        if maxsize < 0:
            maxsize = 0
    elif callable(maxsize) and isinstance(typed, bool):
        # @lru_cache sem parênteses — maxsize é a função
        user_function, maxsize = maxsize, 128
        wrapper = _lru_cache_wrapper(user_function, maxsize, typed, _CacheInfo)
        wrapper.cache_parameters = lambda: {'maxsize': maxsize, 'typed': typed}
        return update_wrapper(wrapper, user_function)
    def decorating_function(user_function):
        wrapper = _lru_cache_wrapper(user_function, maxsize, typed, _CacheInfo)
        wrapper.cache_parameters = lambda: {'maxsize': maxsize, 'typed': typed}
        return update_wrapper(wrapper, user_function)
    return decorating_function  # @lru_cache() ou @lru_cache(maxsize=256)
```

### CPython — cached_property (functools.py:724)
```python
class cached_property:
    def __init__(self, func):
        self.func = func
        self.attrname = None
        self.__doc__ = func.__doc__
        self.__module__ = func.__module__

    def __set_name__(self, owner, name):
        if self.attrname is None:
            self.attrname = name

    def __get__(self, instance, owner=None):
        if instance is None:
            return self
        cache = instance.__dict__
        val = cache.get(self.attrname, _NOT_FOUND)
        if val is _NOT_FOUND:
            val = self.func(instance)
            cache[self.attrname] = val
        return val
```

Padrão: `__set_name__` captura o nome do atributo. `__get__` computa uma vez e armazena em `instance.__dict__`.

### CPython — singledispatch (functools.py:540)
```python
def singledispatch(func):
    registry = {object: func}  # implementação default
    dispatch_cache = weakref.WeakKeyDictionary()

    def dispatch(cls):
        try:
            return dispatch_cache[cls]
        except KeyError:
            impl = registry.get(cls)
            if impl is None:
                impl = _find_impl(cls, registry)  # C3 MRO lookup
            dispatch_cache[cls] = impl
            return impl

    def register(cls, func=None):
        if func is None:
            return lambda f: register(cls, f)  # @register(int)
        registry[cls] = func
        dispatch_cache.clear()
        return func

    def wrapper(*args, **kw):
        return dispatch(args[0].__class__)(*args, **kw)

    wrapper.register = register
    wrapper.dispatch = dispatch
    wrapper.registry = MappingProxyType(registry)
    return update_wrapper(wrapper, func)
```

## Ideias reutilizáveis para MakaiCode

- **Decorator registry (FastAPI/Flask)**: registrar subcomandos CLI do MakaiCode sem modificar as funções — o MakaiCode CLI pode ter `@cli.command("compile")`, `@cli.command("run")` etc.
- **Param accumulation (Click)**: `@option` + `@argument` empilháveis para criar CLI rica. Usar `__click_params__` para acumular options antes de instanciar o Command.
- **`@validate_scene_path`**: decorator de validação style Flask `@setupmethod` — checa se o path existe e termina com .json antes de executar.
- **`@cached_property`**: cachear parsing de project.json, scene.json — computar lazy e cachear em `instance.__dict__`.
- **`@singledispatch`**: despachar por tipo de wallpaper (image, video, scene, effect) sem if/elif gigante.
- **`@timer`**: decorator de profiling (mesmo padrão do `@setupmethod`) que loga tempo de execução de funções do batch_compile.py.
- **Stacked decorators**: `@cli.command("compile")` + `@timer` + `@validate_scene_path` — a ordem importa (de baixo para cima).

## O que NÃO se aplica

- **NÃO usar decorator replacement style (Click) para registro puro**: se a função não precisa ser substituída, usar registry style (FastAPI/Flask) — mais simples e debugável.
- **NÃO se aplica a Rust**: Rust usa `proc_macro` — conceito similar mas implementação totalmente diferente.
- **NÃO usar `@lru_cache` em funções que chamam o motor C++ via subprocess**: o cache não invalida quando o binário do motor muda.
- **NÃO abusar de decorators aninhados**: mais de 3-4 decorators stacked dificulta debugging. Usar decorator registry quando possível.
