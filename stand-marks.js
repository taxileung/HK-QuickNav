// Manual taxi stand marks keyed by CSDI OBJECTID.
// Format: { [id]: { status: "normal" | "dead" | "missing", note?: "short text" } }
// status: "normal" (正常站顯示備註) | "dead" (顯示「死站」標記) | "missing" (於網站隱藏)
const STAND_MARKS = {
  44: { status: "dead" }, // 太祥街介乎筲箕灣道與康祥街
  113: { status: "dead" }, // 佳廉道
  118: { status: "dead", note: "請沿指定路綫進入" }, // 利安道順利邨利溢樓外
  121: { status: "dead" }, // 創業街北面路旁行車線美亞工業大廈外
  164: { status: "dead" }, // 荔灣道（美孚港鐵站）
  227: { status: "dead" }, // 青衣西北交匯處
  283: { status: "dead", note: "邊境禁區！持有禁區紙方可進入！！！" }, // 沙頭角巴士站
  292: { status: "normal", note: "即西貢麥當勞/日本城/星巴克" }, // 親民街
  293: { status: "dead", note: "冇可能有客" }, // 昭信路新寶城外
  295: { status: "dead" }, // 翠嶺路
  298: { status: "dead" }, // 灰窰里
  299: { status: "dead" }, // 灰窰里
  300: { status: "normal", note: "即西貢碼頭" }, // 福民路的北面路旁行車線
  301: { status: "normal", note: "即西貢碼頭" }, // 福民路的南面路旁行車線
  302: { status: "dead", note: "冇可能有客" }, // 坑口道
  303: { status: "dead" }, // 厚德邨
  304: { status: "normal", note: "涼亭及公廁旁" }, // 萬宜水庫東壩
  305: { status: "normal", note: "建議綠的落返坑口站或西貢" }, // 香港科技大學 (北)
  306: { status: "normal", note: "建議綠的落返坑口站或西貢" }, // 香港科技大學 (南)
  311: { status: "missing" }, // 安寧花園
  312: { status: "dead" }, // 白沙灣
  313: { status: "normal", note: "半死站" }, // 寶琳公共運輸交匯處
  314: { status: "dead", note: "冇可能有客" }, // 西貢北公共運輸交匯處
  315: { status: "dead", note: "冇可能有客" }, // 西貢北公共運輸交匯處
  317: { status: "dead" }, // 大網仔停車場
  318: { status: "normal", note: "坑口地鐵綠的站（可上落客）" }, // 坑口站公共交通交匯處的最北落客處
  319: { status: "normal", note: "可上落客" }, // 坑口站公共交通交匯處的最北落客處
  323: { status: "dead" }, // 將軍澳工業中心
  325: { status: "dead" }, // 宜春街
  326: { status: "dead" }, // 毓雅里
  358: { status: "normal", note: "請沿指定路綫進入" }, // 沙田馬場
  380: { status: "missing", note: "位置錯誤" }, // 全安路公共運輸交匯處
  381: { status: "missing", note: "位置錯誤" }, // 富亨邨
  382: { status: "missing", note: "位置錯誤" }, // 富亨邨
  396: { status: "normal", note: "一田" }, // 安邦路
  406: { status: "dead" }, // 大埔頭公共運輸交匯處
  424: { status: "normal", note: "即荃灣地鐵綠的站" }, // 西樓角路政府多層停車場
  482: { status: "missing", note: "已搬遷到新皇崗，資料待更新" }, // 落馬洲管制站
  483: { status: "missing", note: "已搬遷到新皇崗，資料待更新" }, // 落馬洲管制站
  490: { status: "dead" }, // 荃錦公路雷公田村外
};
