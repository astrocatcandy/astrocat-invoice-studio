import AppKit
import WebKit
import PDFKit

final class Studio:NSObject,NSApplicationDelegate,WKScriptMessageHandlerWithReply,WKNavigationDelegate {
    var window:NSWindow!
    var store:Store!
    var preview:NSWindow?
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {true}
    func applicationDidFinishLaunching(_ note:Notification) {
        do {
            let home=CommandLine.arguments.contains("--ui-test") ? FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) : FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]
            store=try Store(home.appendingPathComponent("Astrocat Invoice Studio"))
        } catch { NSAlert(error:error).runModal();NSApp.terminate(nil);return }
        let menu=NSMenu()
        for (title,items) in [("Studio",[("Beenden","terminate:","q")]),("Bearbeiten",[("Rückgängig","undo:","z"),("Ausschneiden","cut:","x"),("Kopieren","copy:","c"),("Einsetzen","paste:","v"),("Alles auswählen","selectAll:","a")])] {
            let sub=NSMenu(title:title)
            for (name,sel,key) in items {sub.addItem(withTitle:name,action:NSSelectorFromString(sel),keyEquivalent:key)}
            menu.addItem(withTitle:title,action:nil,keyEquivalent:"").submenu=sub
        }
        NSApp.mainMenu=menu
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.addScriptMessageHandler(self,contentWorld:.page,name:"studio")
        let view=WKWebView(frame:.zero,configuration:config)
        view.navigationDelegate=self
        let root=Bundle.main.resourceURL!
        view.loadFileURL(root.appendingPathComponent("index.html"),allowingReadAccessTo:root)
        window=NSWindow(contentRect:NSMakeRect(0,0,1120,760),styleMask:[.titled,.closable,.resizable,.miniaturizable],backing:.buffered,defer:false)
        window.title="Astrocat Invoice Studio"
        window.contentView=view;window.minSize=NSSize(width:860,height:580)
        window.center();window.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void) {
        decisionHandler(action.request.url==Bundle.main.url(forResource:"index",withExtension:"html") ? .allow : .cancel)
    }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage,replyHandler:@escaping(Any?,String?)->Void) {
        guard message.frameInfo.isMainFrame,let a=message.body as? Object else {replyHandler(nil,"Ungültige Anfrage");return}
        Task { @MainActor in
            do {replyHandler(try await handle(a),nil)} catch {replyHandler(nil,error.localizedDescription)}
        }
    }
    func handle(_ a:Object) async throws -> Any {
        func val(_ k:String)->String {a[k] as? String ?? ""}
        let id=val("id"),number=val("number")
        func pdf() throws -> Data {try render(a["pages"] as? [[[Any]]] ?? [])}
        switch val("cmd") {
        case "load":return try store.run("SELECT json_object('version',version,'data',json(data)) FROM state")
        case "save":try store.save(val("data"),val("version"),id,number,id.isEmpty ? nil : try pdf())
        case "preview":
            let data=try id.isEmpty ? pdf() : store.document(id)
            let v=PDFView();v.document=PDFDocument(data:data);v.autoScales=true
            let w=NSWindow(contentRect:NSMakeRect(0,0,645,785),styleMask:[.titled,.resizable,.closable],backing:.buffered,defer:false)
            w.isReleasedWhenClosed=false;w.title="Rechnung · "+number;w.contentView=v
            preview?.close();preview=w;w.center();w.makeKeyAndOrderFront(nil)
        case "backup","export":
            let backup=val("cmd")=="backup",panel=NSSavePanel()
            panel.nameFieldStringValue=backup ? "Studio-\(Int(Date().timeIntervalSince1970)).sqlite" : number+".pdf"
            if panel.runModal() == .OK,let url=panel.url {
                if backup {try store.backup(url)} else {try store.document(id).write(to:url,options:.atomic)}
            }
        case "shop":return try await shopify(val("shop"),val("client"),val("secret"),val("query"),val("cursor"))
        case "gmail":try await gmail(val("to"),number,store.document(id),val("token"))
        default:throw Failure("Unbekannte Aktion")
        }
        return true
    }
}
if CommandLine.arguments.contains("--test") {
    try smokeTest()
} else {
    let app=NSApplication.shared
    let delegate=Studio()
    app.setActivationPolicy(.regular);app.delegate=delegate;app.run()
}
