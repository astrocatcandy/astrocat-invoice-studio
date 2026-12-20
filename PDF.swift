import AppKit
typealias Object = [String:Any]
func render(_ pages:[[[Any]]]) throws -> Data {
    let data=NSMutableData()
    var box=CGRect(x:0,y:0,width:595.28,height:841.89)
    guard !pages.isEmpty,let consumer=CGDataConsumer(data:data),let pdf=CGContext(consumer:consumer,mediaBox:&box,nil) else {throw Failure("PDF konnte nicht erstellt werden.")}
    let logo=Bundle.main.url(forResource:"logo",withExtension:"png").flatMap {NSImage(contentsOf:$0)}
    for page in pages {
        pdf.beginPDFPage(nil)
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current=NSGraphicsContext(cgContext:pdf,flipped:false)
        for op in page {
            guard op.count>=3,let x=op[1] as? CGFloat,let top=op[2] as? CGFloat else {throw Failure("Layoutfehler")}
            let y=box.height-top
            switch op[0] as? String {
            case "logo": logo?.draw(in:CGRect(x:x,y:y-82,width:82,height:82))
            case "line":
                pdf.setLineWidth(op[4] as! CGFloat)
                pdf.move(to:CGPoint(x:x,y:y));pdf.addLine(to:CGPoint(x:op[3] as! CGFloat,y:y));pdf.strokePath()
            default:
                let s=op[0] as! String
                var size=op[3] as! CGFloat
                let maxWidth=op[6] as! CGFloat
                while true {
                    let font=(op[4] as! Bool) ? NSFont.boldSystemFont(ofSize:size) : NSFont.systemFont(ofSize:size)
                    let attr:[NSAttributedString.Key:Any]=[.font:font,.foregroundColor:NSColor.black]
                    let width=s.size(withAttributes:attr).width
                    if width<=maxWidth {
                        s.draw(at:NSPoint(x:(op[5] as! Bool) ? x-width : x,y:y+font.descender),withAttributes:attr)
                        break
                    }
                    size-=0.25
                    if size<7 {NSGraphicsContext.restoreGraphicsState(); pdf.endPDFPage(); pdf.closePDF(); throw Failure("Zu langer Text für die Rechnung: "+s.prefix(28))}
                }
            }
        }
        NSGraphicsContext.restoreGraphicsState()
        pdf.endPDFPage()
    }
    pdf.closePDF()
    return data as Data
}
