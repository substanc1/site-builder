import CryptoKit
import Foundation

// Ключ сборки: `sign new` создаёт, `sign pub` показывает открытую часть, `sign text "…"` подписывает.
let a = CommandLine.arguments
func stop(_ t: String) -> Never { FileHandle.standardError.write(Data((t + "\n").utf8)); exit(1) }
if a.count > 1, a[1] == "new" { print(Curve25519.Signing.PrivateKey().rawRepresentation.base64EncodedString()); exit(0) }
guard let d = Data(base64Encoded: (ProcessInfo.processInfo.environment["BUILD_KEY"] ?? "").trimmingCharacters(in: .whitespacesAndNewlines)),
      let key = try? Curve25519.Signing.PrivateKey(rawRepresentation: d) else { stop("Ключ сборки BUILD_KEY не подходит") }
if a.count > 1, a[1] == "pub" { print(key.publicKey.rawRepresentation.base64EncodedString()) }
else if a.count > 2, a[1] == "text" { print(try key.signature(for: Data(a[2].utf8)).base64EncodedString()) }
else { stop("sign new | pub | text …") }
