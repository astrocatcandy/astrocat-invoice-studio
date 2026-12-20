import Foundation
import SQLite3

struct Failure: LocalizedError {
    var errorDescription: String?
    init(_ text:String) {errorDescription = text}
}

final class Store {
    private var db:OpaquePointer?
    let directory:URL
    init(_ base:URL) throws {
        directory = base
        try FileManager.default.createDirectory(at:base,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
        guard sqlite3_open(base.appendingPathComponent("Studio.sqlite").path,&db)==SQLITE_OK else { throw Failure("Datenbank nicht verfügbar.") }
        sqlite3_busy_timeout(db,3000)
        try run("CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, version INTEGER, data TEXT)")
        try run("INSERT OR IGNORE INTO state VALUES(1,0,'{}')")
        try run("CREATE TABLE IF NOT EXISTS archive (id TEXT PRIMARY KEY, number TEXT UNIQUE NOT NULL, pdf TEXT NOT NULL)")
    }
    deinit { sqlite3_close(db) }
    @discardableResult func run(_ sql:String,_ values:[String]=[]) throws -> String {
        var stmt:OpaquePointer?
        guard sqlite3_prepare_v2(db,sql,-1,&stmt,nil)==SQLITE_OK else {throw Failure("Datenbankfehler.")}
        defer {sqlite3_finalize(stmt)}
        for (i,s) in values.enumerated() {
            sqlite3_bind_text(stmt,Int32(i+1),s,-1,unsafeBitCast(-1,to:sqlite3_destructor_type.self))
        }
        switch sqlite3_step(stmt) {
        case SQLITE_ROW: return String(cString:sqlite3_column_text(stmt,0))
        case SQLITE_DONE: return ""
        case SQLITE_CONSTRAINT: throw Failure("Bestellung oder Rechnungsnummer bereits archiviert.")
        default: throw Failure("Speichern fehlgeschlagen. Speicherplatz prüfen.")
        }
    }
    func save(_ data:String,_ version:String,_ id:String,_ number:String,_ pdf:Data?) throws {
        try dailyBackup()
        try run("BEGIN IMMEDIATE")
        do {
            try run("UPDATE state SET data=?,version=version+1 WHERE id=1 AND version=?",[data,version])
            guard sqlite3_changes(db)==1 else {throw Failure("Daten wurden geändert. App neu starten.")}
            if let pdf=pdf {
                try run("INSERT INTO archive VALUES(?,?,?)",[id,number,pdf.base64EncodedString()])
            }
            try run("COMMIT")
        } catch {_ = try? run("ROLLBACK");throw error}
    }
    func document(_ id:String) throws -> Data {
        guard let data=Data(base64Encoded:try run("SELECT pdf FROM archive WHERE id=?",[id])), !data.isEmpty else {throw Failure("PDF fehlt.")}
        return data
    }
    func backup(_ url:URL) throws {try run("VACUUM INTO ?",[url.path])}
}

extension Store {
    // At most one consistent snapshot per day, before the first change.
    func dailyBackup() throws {
        guard try run("SELECT version FROM state") != "0" else {return}
        let folder=directory.appendingPathComponent("Backups")
        let manager=FileManager.default
        try manager.createDirectory(at:folder,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
        let fmt=DateFormatter()
        fmt.locale=Locale(identifier:"en_US_POSIX")
        fmt.dateFormat="yyyy-MM-dd"
        let target=folder.appendingPathComponent(fmt.string(from:Date())+".sqlite")
        guard !manager.fileExists(atPath:target.path) else {return}
        let temp=folder.appendingPathComponent(UUID().uuidString)
        try backup(temp)
        try manager.moveItem(at:temp,to:target)
    }
}
