// Only the exact uploaded texture on a logo plane is special. Keep its placement,
// movement and fades, even if a generated material uses the picture as a stencil.
export function logoPlanes(scene, url, srgb) {
  const planes = [];
  scene.traverse(mesh => {
    const m = mesh.material;
    if (mesh.geometry?.type === 'PlaneGeometry' && m?.isMeshBasicMaterial && (m.map || m.alphaMap)) planes.push(mesh);
  });
  return { update() {
    for (const mesh of planes) {
      const m = mesh.material;
      const texture = m.map?.image?.src === url ? m.map : m.alphaMap?.image?.src === url ? m.alphaMap : null;
      if (!texture) continue; // TextureLoader may still be decoding.
      if (m.map !== texture || m.alphaMap || texture.colorSpace !== srgb) {
        texture.colorSpace = srgb;
        texture.needsUpdate = true;
        m.map = texture;
        m.alphaMap = null;
        m.needsUpdate = true;
      }
      m.color.set(0xffffff);
      const { width, height } = mesh.geometry.parameters;
      const ratio = Math.abs(width * mesh.scale.x / (height * mesh.scale.y));
      const target = texture.image.width / texture.image.height;
      if (!(ratio > 0 && target > 0 && Number.isFinite(ratio) && Number.isFinite(target))) continue;
      if (ratio > target) mesh.scale.x *= target / ratio;
      else mesh.scale.y *= ratio / target;
    }
  } };
}
