// Fotografías REALES de trabajos y servicios de H&O (recortes de sus publicaciones en Instagram).
// Las descripciones dicen solo lo que la foto o la publicación original muestran.
// Para sumar una: dejarla en /public/images/ho/<servicio>/ y agregarla aquí.
export type Photo = { src: string; alt: string; width: number; height: number; caption: string };

const p = (path: string, width: number, height: number, alt: string, caption: string): Photo => ({ src: `/images/ho/${path}`, width, height, alt, caption });

export const photos = {
  pov: p("revision-tecnica/revision-tecnica-proceso-01.webp", 739, 928, "Vista desde un Kia durante una revisión técnica: delante, una Ford F-150 en la fila", "Revisión técnica de una Ford F-150 y un Kia"),
  mantencion: p("mecanica/mecanica-mantencion-01.webp", 739, 515, "Volkswagen sobre un elevador mientras un técnico trabaja en la rueda delantera", "Mantención de 60.000 km y servicio de frenos"),
  suspension: p("mecanica/mecanica-suspension-01.webp", 731, 915, "Amortiguador y resorte delantero de un Nissan Qashqai", "Nissan Qashqai: amortiguación, bieletas y cazoletas"),
  tahoeMotor: p("mecanica/mecanica-motor-02.webp", 731, 1015, "Motor de una Chevrolet Tahoe con el capó abierto", "Chevrolet Tahoe: aceite, filtro y bujías"),
  motorAzul: p("mecanica/mecanica-motor-01.webp", 731, 594, "Compartimento del motor de una camioneta azul, con la transmisión a la vista", "Reparación mecánica en una camioneta"),
  tahoe: p("carroceria/carroceria-tahoe-01.webp", 739, 655, "Frente de una Chevrolet Tahoe plateada", "Chevrolet Tahoe: carrocería y pintura"),
  frontal: p("carroceria/carroceria-proceso-01.webp", 575, 1130, "Frente de un auto con el parachoques desmontado y el capó abierto", "Reparación de frontal, en proceso"),
  bt50: p("carroceria/carroceria-bt50-01.webp", 923, 691, "Mazda BT-50 negra con daño en la parte trasera, junto a otro auto", "Mazda BT-50: portón, faldones y parachoques"),
  honda: p("electricidad/electricidad-honda-01.webp", 739, 575, "Honda con el capó abierto durante un trabajo eléctrico", "Honda: focos, luces e instalación"),
  vidrios: p("vidrios/vidrios-parabrisas-01.webp", 739, 630, "Cambio de parabrisas de un Mercedes-Benz: el vidrio nuevo sobre un soporte junto al auto", "Mercedes-Benz: cambio de parabrisas"),
  bmw: p("revision-tecnica/revision-tecnica-auto-bmw-01.webp", 923, 820, "BMW blanco en la planta de revisión técnica", "BMW en revisión técnica"),
  ranger: p("revision-tecnica/revision-tecnica-auto-ranger-01.webp", 923, 760, "Ford Ranger plateada en la planta de revisión técnica", "Ford Ranger en revisión técnica"),
  suzuki: p("revision-tecnica/revision-tecnica-auto-suzuki-01.webp", 923, 760, "Suzuki gris en la planta de revisión técnica", "Suzuki en revisión técnica"),
};

export type Pair = { id: string; title: string; work: string; before: Photo; after: Photo };

export const pairs: Pair[] = [
  {
    id: "aveo",
    title: "Chevrolet Aveo",
    work: "Pintura de la parte trasera",
    before: p("before-after/aveo-before-01.webp", 923, 630, "Antes: Chevrolet Aveo azul con la pintura del portón trasero desprendida", "Antes"),
    after: p("before-after/aveo-after-01.webp", 923, 818, "Después: Chevrolet Aveo azul con la parte trasera repintada", "Después"),
  },
  {
    id: "vw",
    title: "Volkswagen",
    work: "Reparación de golpe frontal y pintura",
    before: p("before-after/vw-before-01.webp", 923, 688, "Antes: Volkswagen blanco con el frente chocado, capó doblado y foco roto", "Antes"),
    after: p("before-after/vw-after-01.webp", 923, 818, "Después: el mismo Volkswagen con el frente reparado y pintado", "Después"),
  },
];
