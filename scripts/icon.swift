import AppKit
for size in [192,512] {
let b=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:size,pixelsHigh:size,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
NSGraphicsContext.saveGraphicsState();NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:b)
let t=NSAffineTransform();t.scale(by:CGFloat(size)/128);t.concat()
let box=NSBezierPath(roundedRect:NSRect(x:0,y:0,width:128,height:128),xRadius:29,yRadius:29)
NSGradient(starting:NSColor(calibratedRed:0.87,green:0.44,blue:0.96,alpha:1),ending:NSColor(calibratedRed:0.53,green:0.22,blue:0.84,alpha:1))!.draw(in:box,angle:-75)
let band=NSBezierPath();band.move(to:NSPoint(x:31,y:58));band.line(to:NSPoint(x:31,y:71));band.curve(to:NSPoint(x:97,y:71),controlPoint1:NSPoint(x:31,y:115),controlPoint2:NSPoint(x:97,y:115));band.line(to:NSPoint(x:97,y:58));band.lineWidth=9;band.lineCapStyle = .round;NSColor.white.setStroke();band.stroke()
NSColor.white.setFill();for x in [24,86]{NSBezierPath(roundedRect:NSRect(x:x,y:31,width:18,height:34),xRadius:9,yRadius:9).fill()}
let p=NSBezierPath();p.move(to:NSPoint(x:56,y:69));p.line(to:NSPoint(x:56,y:38));p.line(to:NSPoint(x:79,y:54));p.close();p.lineJoinStyle = .round;p.lineWidth=4;p.fill();p.stroke()
NSGraphicsContext.restoreGraphicsState();try b.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"assets/icon-\(size).png"))
}
