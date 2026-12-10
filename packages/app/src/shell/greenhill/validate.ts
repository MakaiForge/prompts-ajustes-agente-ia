import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { nemesis, enigma, kosinski } from "./decode"

const sha = (d: Uint8Array) => createHash("sha256").update(d).digest("hex")

const ghz1 = new Uint8Array(readFileSync("/tmp/s1extract/8x8 - GHZ1.nem"))
const ghz2 = new Uint8Array(readFileSync("/tmp/s1extract/8x8 - GHZ2.nem"))
const eni = new Uint8Array(readFileSync("/tmp/s1extract/GHZ.eni"))
const kos = new Uint8Array(readFileSync("/tmp/s1extract/GHZ.kos"))

const n1 = nemesis(ghz1)
const n2 = nemesis(ghz2)
const e = enigma(eni)
const k = kosinski(kos)

console.log("nemesis GHZ1", n1.length, sha(n1), "\n  want 14752 7bdd84bc47b035f3f5218ff448dfe407e20375fed0fbfb24bf233315e49d2e36")
console.log("nemesis GHZ2", n2.length, sha(n2), "\n  want 11808 4fab73008e9f868a067e77b2a914295e58c30a37cba3a3e61f1da957d794667d")
const eBytes = new Uint8Array(e.length * 2)
for (let i = 0; i < e.length; i++) { eBytes[i*2] = e[i]! >> 8; eBytes[i*2+1] = e[i]! & 0xff }
console.log("enigma words", e.length, "bytes", eBytes.length, sha(eBytes), "\n  want 3512 2898c48678fb1f7abaa4008d83748302f4d5ca22bc881ae1d55748ed63011675")
console.log("kosinski", k.length, sha(k), "\n  want 41984 3bd8570f3a6aedcb6d709abaf81834af445a1eb8f105d0380a92650c53368078")
