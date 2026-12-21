/**
 * The colours of materials in the 3D scene and of the drawn stand-ins: paper, kraft board, wood, truck paint. They
 * are colours of things, not of the interface, so they are not theme tokens and do not change with the theme
 * (script, section 3: "màu nâu kraft đến từ ảnh và từ vật liệu thùng carton, không thành token giao diện"). The one
 * place such a colour is typed.
 */
export const MATERIALS = {
  paper: "#f6f5f1",
  paperInside: "#ecebe6",
  kraft: "#b58c5e",
  kraftDark: "#8d6a43",
  kraftLight: "#c9a57a",
  tape: "#d9c7a3",
  label: "#fbfbf8",
  labelInk: "#1f201d",
  wood: "#a98a62",
  truckPaint: "#eeeeea",
  truckDark: "#26282b",
  truckTrim: "#c3c5c7",
  tyre: "#17181a",
  hub: "#8d9096",
  glass: "#0f1418",
  documentInk: "#2b2d2a",
  documentRule: "#d5d6d1",
  documentFill: "#eceee9",
  stamp: "#b42318",
  petTint: "#cfe4ee",
  ppTint: "#f1f2ee",
} as const;
