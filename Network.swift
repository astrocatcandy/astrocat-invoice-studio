import Foundation
final class NoRedirect:NSObject,URLSessionTaskDelegate {
    func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping(URLRequest?)->Void){completionHandler(nil)}
}
func post(_ url:String,_ headers:[String:String],_ body:Data) async throws -> Object {
    var req=URLRequest(url:URL(string:url)!)
    req.httpMethod="POST";req.httpBody=body
    req.allHTTPHeaderFields=headers
    let session=URLSession(configuration:.ephemeral,delegate:NoRedirect(),delegateQueue:nil)
    defer {session.finishTasksAndInvalidate()}
    let (data,response)=try await session.data(for:req)
    let status=(response as? HTTPURLResponse)?.statusCode ?? 0
    guard (200...299).contains(status),let obj=try JSONSerialization.jsonObject(with:data) as? Object else {
        throw Failure("API-Fehler (HTTP \(status)). Zugang und Berechtigungen prüfen.")
    }
    return obj
}
func shopify(_ shop:String,_ client:String,_ secret:String,_ query:String,_ cursor:String) async throws -> Object {
    guard shop.range(of:"^[a-z0-9][a-z0-9-]*[.]myshopify[.]com$",options:.regularExpression) != nil else {throw Failure("Shop-Domain prüfen.")}
    let base="https://"+shop+"/admin/"
    var token=secret
    if !client.isEmpty {
        var form=URLComponents()
        form.queryItems=["grant_type":"client_credentials","client_id":client,"client_secret":secret].map {URLQueryItem(name:$0.key,value:$0.value)}
        let result=try await post(base+"oauth/access_token",["Content-Type":"application/x-www-form-urlencoded"],Data(form.percentEncodedQuery!.replacingOccurrences(of:"+",with:"%2B").utf8))
        guard let t=result["access_token"] as? String else {throw Failure("Shopify-Zugang prüfen.")}
        token=t
    }
    let variables:[String:String]=cursor.isEmpty ? [:] : ["cursor":cursor]
    let body=try JSONSerialization.data(withJSONObject:["query":query,"variables":variables] as Object)
    return try await post(base+"api/2026-10/graphql.json",["Content-Type":"application/json","X-Shopify-Access-Token":token],body)
}
func gmail(_ to:String,_ number:String,_ data:Data,_ token:String) async throws {
    guard to.range(of:"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}$",options:.regularExpression) != nil,
          number.range(of:"^[A-Za-z0-9_-]+$",options:.regularExpression) != nil else { throw Failure("E-Mail oder Nummer prüfen.") }
    let boundary=UUID().uuidString
    let body=["To: "+to,"Subject: Astrocat Candy | Rechnung "+number,"MIME-Version: 1.0",
      "Content-Type: multipart/mixed; boundary=\""+boundary+"\"","","--"+boundary,
      "Content-Type: text/plain; charset=UTF-8","Content-Transfer-Encoding: base64","",
      Data("Guten Tag,\n\nanbei erhalten Sie Ihre Rechnung. Vielen Dank für Ihre Bestellung!\n\nViele Grüße aus Berlin\nAstrocat Candy".utf8).base64EncodedString(options:.lineLength76Characters),
      "--"+boundary,"Content-Type: application/pdf","Content-Disposition: attachment; filename=\""+number+".pdf\"",
      "Content-Transfer-Encoding: base64","",data.base64EncodedString(options:.lineLength76Characters),"--"+boundary+"--",""].joined(separator:"\r\n")
    let raw=Data(body.utf8).base64EncodedString().replacingOccurrences(of:"+",with:"-").replacingOccurrences(of:"/",with:"_")
    _ = try await post("https://gmail.googleapis.com/gmail/v1/users/me/drafts",["Authorization":"Bearer "+token,"Content-Type":"application/json"],JSONSerialization.data(withJSONObject:["message":["raw":raw]]))
}
