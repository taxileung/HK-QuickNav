// Add places here. Use WGS84 latitude and longitude in decimal degrees.
const CUSTOM_PLACES = [
  {
    name: "坑口地鐵綠的站",
    area: "坑口",
    aliases: ["坑口站", "坑口地鐵站", "坑口港鐵站"],
    latitude: 22.3156252,
    longitude: 114.2653546,
    note: "名成街",
    hideVerifiedLabel: true
  },
  {
    name: "荃灣地鐵綠的站",
    area: "荃灣",
    aliases: ["荃灣站", "荃灣地鐵站", "荃灣港鐵站"],
    latitude: 22.3725620,
    longitude: 114.1192254,
    note: "西樓角路",
    hideVerifiedLabel: true
  },
  {
    name: "順利邨綠的站",
    area: "順利邨",
    areaAliases: ["順利"],
    aliases: [],
    taxiOnlyPriority: true,
    latitude: 22.3312537,
    longitude: 114.2267076,
    note: "利安道",
    videoUrl: "https://youtu.be/HGFBBeOAgSs?si=qAJXDhtD1XWXnpv9",
    hideVerifiedLabel: true
  },
  {
    name: "北港舊村",
    aliases: ["北港村", "北港"],
    latitude: 22.3789335,
    longitude: 114.2590973,
    note: "北港路"
  },
  {
    name: "東壩小巴站",
    area: "東壩",
    areaAliases: ["萬宜水庫", "萬宜"],
    bareAreaMatch: true,
    qualifierSuffixes: ["小巴站", "小巴", "巴士站", "巴士"],
    latitude: 22.3619400,
    longitude: 114.3714500,
    note: "萬宜水庫東壩"
  },
  {
    name: "東壩的士站、涼亭、公廁",
    area: "東壩",
    areaAliases: ["萬宜水庫", "萬宜"],
    bareAreaMatch: true,
    qualifierSuffixes: ["的士站", "的士", "涼亭", "公廁", "廁所"],
    latitude: 22.3655038,
    longitude: 114.3739465,
    note: "萬宜水庫東壩",
    hideVerifiedLabel: true
  },
  {
    name: "白腊村",
    aliases: ["白腊"],
    locationPrefixes: ["西貢"],
    searchVariants: [["腊", "臘", "蠟", "鑞", "立", "納", "衲", "吶"]],
    latitude: 22.3590314,
    longitude: 114.3620671
  },
];
