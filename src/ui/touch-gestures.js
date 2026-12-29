// Touch input is tracked by pointer id, so a second finger never replaces a drag.
export function createTouchGestures({ stage, getOrigin, canInteract, onStart, onPan, onPinchStart, onPinch, onEnd }) {
  const points = new Map();
  let pinching = false, previousDistance = 0, suppressUntil = 0;

  const distance = () => {
    const [a, b] = points.values();
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const suppressClick = () => { suppressUntil = performance.now() + 400; };
  const clear = () => {
    if (points.size) suppressClick();
    points.clear();
    pinching = false;
    previousDistance = 0;
    onEnd();
  };
  stage.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" || !canInteract()) return;
    const origin = getOrigin(event.target);
    if (!origin) return;
    if (!points.size) {
      suppressUntil = 0;
      onStart(event);
    }
    const point = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY };
    points.set(event.pointerId, point);
    // Keep a plain tap on a pin targeted at that pin, not at the canvas.
    origin.setPointerCapture(event.pointerId);
    if (points.size >= 2) {
      pinching = true;
      previousDistance = distance();
      suppressClick();
      onPinchStart();
    }
  }, true);
  stage.addEventListener("pointermove", (event) => {
    const point = points.get(event.pointerId);
    if (!point) return;
    if (!canInteract()) { clear(); return; }
    const dx = event.clientX - point.x, dy = event.clientY - point.y;
    point.x = event.clientX;
    point.y = event.clientY;
    if (pinching) {
      suppressClick();
      if (points.size >= 2) {
        const next = distance();
        if (previousDistance > 4 && next > 4) {
          onPinch(Math.log(next / previousDistance));
        }
        previousDistance = next;
      }
      // A remaining finger must not pull the map back to the overview.
      return;
    }
    if (Math.hypot(point.x - point.startX, point.y - point.startY) > 9) suppressClick();
    onPan(dx, dy);
  }, true);
  const end = (event) => {
    if (!points.delete(event.pointerId)) return;
    if (event.type !== "pointerup" || pinching) suppressClick();
    if (!points.size) {
      pinching = false;
      previousDistance = 0;
      onEnd();
    } else if (points.size >= 2) {
      previousDistance = distance();
    }
  };
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
    stage.addEventListener(name, end, true);
  }
  window.addEventListener("blur", clear);
  return {
    clear,
    suppressesClick: () => pinching || performance.now() < suppressUntil
  };
}
