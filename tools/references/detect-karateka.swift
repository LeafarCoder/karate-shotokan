// Native macOS Vision analysis. Writes geometry only; never alters source pixels.
import Foundation
import Vision
import ImageIO

let input = URL(fileURLWithPath: CommandLine.arguments[1])
let output = URL(fileURLWithPath: CommandLine.arguments[2])
let files = try JSONSerialization.jsonObject(with: Data(contentsOf: input)) as! [String]
var results: [[String: Any]] = []
func overlap(_ a: CGRect, _ b: CGRect) -> CGFloat {
    let c = a.intersection(b)
    return c.isNull ? 0 : c.width*c.height / max(0.00001,a.width*a.height+b.width*b.height-c.width*c.height)
}
for (i, path) in files.enumerated() {
    autoreleasepool {
        do {
            let url = URL(fileURLWithPath: path)
            let source = CGImageSourceCreateWithURL(url as CFURL, nil)!
            let props = CGImageSourceCopyPropertiesAtIndex(source, 0, nil)! as NSDictionary
            let width = props[kCGImagePropertyPixelWidth] as! Int
            let height = props[kCGImagePropertyPixelHeight] as! Int
            let people = VNDetectHumanRectanglesRequest()
            people.upperBodyOnly = false
            let pose = VNDetectHumanBodyPoseRequest()
            let handler = VNImageRequestHandler(url: url, options: [:])
            try handler.perform([people, pose])
            let candidates = (people.results ?? []).filter { $0.confidence > 0.25 }
            var winner = candidates.max { a,b in
                func score(_ r: CGRect) -> CGFloat {
                    r.width*r.height*(1-0.18*abs(r.midX-0.5))
                }
                return score(a.boundingBox)<score(b.boundingBox)
            }?.boundingBox
            var method = "person-and-pose"
            let poses = (pose.results ?? []).compactMap { observation -> (CGRect, Float)? in
                guard let points = try? observation.recognizedPoints(.all) else { return nil }
                let good = points.values.filter { $0.confidence >= 0.13 }
                guard good.count >= 5 else { return nil }
                let xs=good.map { $0.location.x }, ys=good.map { $0.location.y }
                return (CGRect(x:xs.min()!,y:ys.min()!,width:xs.max()!-xs.min()!,height:ys.max()!-ys.min()!),observation.confidence)
            }
            if let body=winner {
                if let matched=poses.max(by:{overlap($0.0,body)<overlap($1.0,body)}),overlap(matched.0,body)>0.1 {
                    winner=body.union(matched.0)
                }
            } else if let fallback=poses.max(by:{$0.0.width*$0.0.height<$1.0.width*$1.0.height}) {
                winner=fallback.0;method="pose-only"
            }
            var row: [String:Any] = ["file":path,"width":width,"height":height]
            if let r=winner {
                // Convert bottom-left Vision coordinates to top-left image pixels.
                row["box"]=[Double(r.minX)*Double(width),Double(1-r.maxY)*Double(height),Double(r.width)*Double(width),Double(r.height)*Double(height)]
                row["method"]=method
            } else {row["method"]="not-detected"}
            results.append(row)
        } catch { results.append(["file":path,"method":"error","error":String(describing:error)]) }
    }
    if i % 25 == 0 { fputs("Analysed \(i+1)/\(files.count)\n",stderr) }
}
try JSONSerialization.data(withJSONObject:results,options:[.sortedKeys]).write(to:output)
