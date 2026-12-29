import { isNewsGridType } from '../../utils/appLayoutHelpers';

export const processUploadedImage = (file, el, canvasElements, pageMaxW, pageMaxH, onUpdateElement) => {
  if (!file) return;
  const reader = new FileReader();

  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      const isVertical = img.height > img.width;
      const aspectRatio = img.width / img.height;

      const parentGrid = canvasElements.find(
        g =>
          isNewsGridType(g.type) &&
          el.x >= g.x - 15 &&
          el.x <= g.x + g.width + 15 &&
          el.y >= g.y - 15 &&
          el.y <= g.y + g.height + 15
      );

      if (el.type === 'CIRCLE_PHOTO') {
        const maxDiam = parentGrid
          ? Math.max(80, Math.min(Math.round(parentGrid.width * 0.36), Math.round(parentGrid.height * 0.55), 140))
          : Math.max(el.width || 110, 110);
        const nextX = parentGrid
          ? Math.max(20, Math.min(pageMaxW - maxDiam - 20, parentGrid.x + Math.max(4, parentGrid.width - maxDiam - 6)))
          : el.x;
        const nextY = parentGrid
          ? Math.max(20, Math.min(pageMaxH - maxDiam - 20, parentGrid.y + 4))
          : el.y;

        if (onUpdateElement) {
          onUpdateElement(el.id, {
            imageUrl: event.target.result,
            x: nextX,
            y: nextY,
            width: maxDiam,
            height: maxDiam,
            photoZoom: 1,
            photoOffsetY: 0,
            isVerticalPhoto: isVertical
          });
        }
      } else {
        const targetW = parentGrid
          ? Math.max(85, Math.min(Math.round(parentGrid.width * 0.4), 165))
          : (el.width || 135);
        const rawH = Math.round(targetW / (aspectRatio || 1.2));
        const targetH = parentGrid
          ? Math.max(70, Math.min(rawH, Math.round(parentGrid.height * 0.55), 145))
          : rawH;
        const nextX = parentGrid
          ? Math.max(20, Math.min(pageMaxW - targetW - 20, parentGrid.x + Math.max(4, parentGrid.width - targetW - 6)))
          : el.x;
        const nextY = parentGrid
          ? Math.max(20, Math.min(pageMaxH - targetH - 20, parentGrid.y + 4))
          : el.y;

        if (onUpdateElement) {
          onUpdateElement(el.id, {
            imageUrl: event.target.result,
            x: nextX,
            y: nextY,
            width: targetW,
            height: targetH,
            isVerticalPhoto: isVertical
          });
        }
      }
    };
    img.src = event.target.result;
  };

  reader.readAsDataURL(file);
};

export const getOverlappingImages = (textEl, canvasElements) => {
  return canvasElements.filter(other =>
    (other.type === 'PICTURE' || other.type === 'CIRCLE_PHOTO') &&
    other.x < textEl.x + textEl.width &&
    other.x + other.width > textEl.x &&
    other.y < textEl.y + textEl.height &&
    other.y + other.height > textEl.y
  );
};
                               
