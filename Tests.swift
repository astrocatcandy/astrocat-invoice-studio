import Foundation
func smokeTest() throws {
    let dir=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    defer {try? FileManager.default.removeItem(at:dir)}
    let s=try Store(dir)
    let pages=try JSONSerialization.jsonObject(with:FileHandle.standardInput.readDataToEndOfFile()) as! [[[Any]]]
    let pdf=try render(pages)
    try s.save("{}","0","order","A",pdf)
    for (id,n) in [("order","B"),("other","A")] {
        do {try s.save("{}","1",id,n,pdf);fatalError("Duplicate accepted")} catch is Failure {}
    }
    try s.dailyBackup()
    try s.backup(dir.appendingPathComponent("backup.db"))
    let stored=try s.document("order")
    assert(stored==pdf)
    try stored.write(to:URL(fileURLWithPath:"build/sample.pdf"))
    print("PDF, SQLite, duplicate protection and backup OK")
}

import WebKit
extension Studio {
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!) {
        guard CommandLine.arguments.contains("--ui-test") else {return}
        let script="""
        for(let i=0;i<60&&!state;i++) await new Promise(r=>setTimeout(r,100))
        if(!state)throw Error(document.body.innerText)
        await act("demo")
        await act("preview")
        await act("close")
        await new Promise(r=>setTimeout(r,120))
        state.profile=demoProfile
        state.orders=[{...sample,id:"test-order",number:"TEST-1"}]
        draw()
        await act("open0")
        await act("confirm")
        await act("final")
        await act("preview")
        const saved=JSON.parse(await call("load"))
        if(!saved.data.orders[0].final)throw Error("Archive failed")
        return document.querySelector("tbody").innerText
        """
        webView.callAsyncJavaScript(script,arguments:[:],in:nil,in:.page) { result in
            switch result {
            case .success(let value):print("UI OK",value);exit(0)
            case .failure(let error):print(error as NSError);exit(1)
            }
        }
    }
}
