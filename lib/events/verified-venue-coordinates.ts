// Exact venue-level fallback for catalogue records without coordinates.
 // Never infer a district centroid or overwrite valid event-specific coordinates.
 // Source coordinates: named venue map, checked 2026-12-07 HKT.
type Coordinates={latitude:number;longitude:number};
const venues:Readonly<Record<string,Coordinates>>={
 "香港藝術館":{latitude:22.293547,longitude:114.172025}, // https://en.wikipedia.org/wiki/Hong_Kong_Museum_of_Art
 "M+ Learning Hub":{latitude:22.30083,longitude:114.15915}, // https://mapcarta.com/W549702815
 "M+ Workshop 2":{latitude:22.30083,longitude:114.15915},
 "香港科學館1樓地球科學展廳 Discovery Corner":{latitude:22.301021,longitude:114.17751}, // https://en.wikipedia.org/wiki/Hong_Kong_Science_Museum
 "香港科學館地下生物多樣性展廳 Nature Lab":{latitude:22.301021,longitude:114.17751},
 "尖沙咀公共圖書館":{latitude:22.3016,longitude:114.17853}, // https://mapcarta.com/N1697823539; official library: https://www.hkpl.gov.hk/en/locations/yau-tsim-mong/library/tsim-sha-tsui.html
};
export function resolveVerifiedVenueCoordinates<T extends {venue_name?:string|null;latitude?:number|null;longitude?:number|null}>(event:T):T{
 const lat=event.latitude,lon=event.longitude;
 if(lat!=null&&lon!=null&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lon))&&Number(lat)>=22.10&&Number(lat)<=22.60&&Number(lon)>=113.80&&Number(lon)<=114.50)return event;
 const name=(event.venue_name||"").trim();
 const coords=Object.prototype.hasOwnProperty.call(venues,name)?venues[name]:undefined;
 return coords?{...event,...coords}:event;
}
