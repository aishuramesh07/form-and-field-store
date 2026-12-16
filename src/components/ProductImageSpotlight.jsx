import { useRef } from "react";

export default function ProductImageSpotlight({ className, children }) {
  const frameRef = useRef(null);

  function handlePointerMove(event) {
    if (event.pointerType === "touch" || !frameRef.current) return;

    const bounds = frameRef.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
    const y = Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height));
    const imageFrame = frameRef.current.querySelector(".product-spotlight-frame");
    if (!imageFrame) return;

    imageFrame.style.setProperty("--tilt-x", `${(0.5 - y) * 12}deg`);
    imageFrame.style.setProperty("--tilt-y", `${(x - 0.5) * 12}deg`);
    frameRef.current.classList.add("is-spotlit");
  }

  function handlePointerLeave() {
    if (!frameRef.current) return;
    const imageFrame = frameRef.current.querySelector(".product-spotlight-frame");
    if (!imageFrame) return;

    imageFrame.style.setProperty("--tilt-x", "0deg");
    imageFrame.style.setProperty("--tilt-y", "0deg");
    frameRef.current.classList.remove("is-spotlit");
  }

  return (
    <div
      className={`${className}-shell product-spotlight-shell`}
      ref={frameRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className={`${className} product-spotlight-frame`}>
        {children}
      </div>
    </div>
  );
}
