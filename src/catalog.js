import city from "../data/map/city.json";
import panoramas from "../tours/panoramas.json";
import cases from "../data/projects/portfolio-cases.json";
import extraMarkers from "../data/projects/extra-markers.json";
const markers = [
  { id: "villa", address: "Красный переулок, 8Б" },
  { id: "japandi", address: "проспект Ленина, 69/13" },
  { id: "light-classic", address: "улица Горького, 47" },
  ...extraMarkers
];
export function photoUrl(file) {
  return "tours/" + file + "?pano=1";
}
export const projectNumber = (index) => String(index + 1).padStart(2, "0");
export const projects = markers.map((marker, index) => {
  const panorama = panoramas.find((item) => item.id === marker.id);
  const study = cases[marker.id];
  if (!panorama || !study || !city.markers[index]) {
    throw new Error("Incomplete demonstration project: " + marker.id);
  }
  return {
    id: marker.id,
    address: marker.address,
    name: panorama.referenceName,
    description: panorama.desc,
    image: photoUrl(panorama.photos[0].file),
    marker: city.markers[index],
    panorama: {
      url: photoUrl(panorama.pano),
      yaw: panorama.startYaw ?? panorama.photos[0].yaw ?? 0,
      pitch: panorama.startPitch ?? 0
    },
    photos: panorama.photos.map((photo) => ({ ...photo, src: photoUrl(photo.file) })),
    details: panorama.products.map((detail) => ({ ...detail, kind: detail.kind || "product" })),
    study
  };
});
export const totalProjects = String(projects.length).padStart(2, "0");
export function detailPrice(detail) {
  return Number(detail.price).toLocaleString("ru-RU") + " ₽" + (detail.unit && detail.unit !== "шт." ? " / " + detail.unit : "");
}
