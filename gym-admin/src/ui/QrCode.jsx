import {useMemo} from "react";
import QRCode from "qrcode";

export function QrCode({text, label}) {
  const {size, path} = useMemo(() => {
    const {modules} = QRCode.create(text, {errorCorrectionLevel: "M"});
    let drawn = "";
    for (let y = 0; y < modules.size; y++) {
      for (let x = 0; x < modules.size; x++) {
        if (modules.get(y, x)) drawn += `M${x + 4} ${y + 4}h1v1h-1z`;
      }
    }
    return {size: modules.size + 8, path: drawn};
  }, [text]);
  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <path fill="#fff" d={`M0 0h${size}v${size}H0z`} /><path fill="#000" d={path} />
    </svg>
  );
}
