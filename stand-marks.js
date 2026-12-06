// Manual taxi stand marks keyed by CSDI OBJECTID (plus custom stands >= 10001).
// status: "normal" | "dead" | "dead_red" | "dead_green" | "missing"
const STAND_MARKS = {
  44: { status: "dead" }, // 太祥街介乎筲箕灣道與康祥街
  113: { status: "dead" }, // 佳廉道
  118: { status: "dead", note: "請沿指定路綫進入" }, // 利安道順利邨利溢樓外
  121: { status: "dead" }, // 創業街北面路旁行車線美亞工業大廈外
  130: { status: "missing" }, // 觀塘茜發道西行近其與麗港南街交界處
  164: { status: "dead" }, // 荔灣道（美孚港鐵站）
  227: { status: "dead" }, // 青衣西北交匯處
  283: { status: "dead", note: "邊境禁區！持有禁區紙方可進入！！！" }, // 沙頭角巴士站
  285: { status: "missing", note: "綠的站已搬遷，紅的站已移除" }, // 公共運輸交匯處上水港鐵站外
  292: { status: "normal", aliases: ["西貢麥當勞","西貢日本城","西貢星巴克"] }, // 親民街
  293: { status: "dead", note: "杳無人煙" }, // 昭信路新寶城外
  295: { status: "dead", note: "杳無人煙" }, // 翠嶺路
  298: { status: "dead" }, // 灰窰里
  299: { status: "dead" }, // 灰窰里
  300: { status: "normal", aliases: ["西貢碼頭"] }, // 福民路的北面路旁行車線
  301: { status: "normal", aliases: ["西貢碼頭"] }, // 福民路的南面路旁行車線
  302: { status: "dead", note: "杳無人煙" }, // 坑口道
  303: { status: "dead" }, // 厚德邨
  304: { status: "normal", note: "涼亭及公廁旁" }, // 萬宜水庫東壩
  309: { status: "dead" }, // 將軍澳康城站公共運輸交匯處
  311: { status: "missing" }, // 安寧花園
  312: { status: "dead" }, // 白沙灣
  313: { status: "normal", note: "半死站" }, // 寶琳公共運輸交匯處
  314: { status: "dead", note: "杳無人煙", aliases: ["西貢警署"] }, // 西貢北公共運輸交匯處
  315: { status: "dead", note: "杳無人煙", aliases: ["西貢警署"] }, // 西貢北公共運輸交匯處
  317: { status: "dead" }, // 大網仔停車場
  318: { status: "normal", note: "可上落客", aliases: ["坑口地鐵綠的站"] }, // 坑口站公共交通交匯處的最北落客處
  319: { status: "normal", note: "可上落客" }, // 坑口站公共交通交匯處的最北落客處
  322: { status: "normal", aliases: ["將軍澳中心"] }, // 唐德街近唐明苑
  323: { status: "dead" }, // 將軍澳工業中心
  325: { status: "dead" }, // 宜春街
  326: { status: "dead" }, // 毓雅里
  358: { status: "normal", note: "請沿指定路綫進入" }, // 沙田馬場
  380: { status: "missing", note: "位置錯誤" }, // 全安路公共運輸交匯處
  381: { status: "missing", note: "位置錯誤" }, // 富亨邨
  382: { status: "missing", note: "位置錯誤" }, // 富亨邨
  393: { status: "normal", aliases: ["翠屏的士站"] }, // 安祥路
  396: { status: "normal", note: "一田" }, // 安邦路
  424: { status: "normal", note: "即荃灣地鐵綠的站" }, // 西樓角路政府多層停車場
  482: { status: "missing", note: "已搬遷到新皇崗，資料待更新" }, // 落馬洲管制站
  483: { status: "missing", note: "已搬遷到新皇崗，資料待更新" }, // 落馬洲管制站
};

const CUSTOM_TAXI_STANDS = [
  {"id":10001,"r":"N","d":"西貢","n":"將軍澳醫院急症室","t":"both","lat":22.317291,"lng":114.270061,"e":"Tseung Kwan O Hospital (A&E)"},
  {"id":10002,"r":"N","d":"西貢","n":"將軍澳醫院正門","t":"urban","lat":22.317992,"lng":114.26952,"e":"Tseung Kwan O Hospital (Main Entrance)"},
  {"id":10003,"r":"N","d":"西貢","n":"富寧花園","t":"urban","lat":22.319725,"lng":114.267357,"e":"Fu Ning Garden"},
  {"id":10004,"r":"N","d":"西貢","n":"日出康城領都","t":"urban","lat":22.294762,"lng":114.272794},
  {"id":10005,"r":"N","d":"西貢","n":"日出康城商場","t":"urban","lat":22.293648,"lng":114.270127},
  {"id":10006,"r":"N","d":"西貢","n":"東港城","t":"urban","lat":22.315769,"lng":114.265863},
];
