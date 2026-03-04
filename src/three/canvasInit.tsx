import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { Leva } from "leva";
import CanvasContent from "./canvasContent";
import { WebGPURenderer } from "three/webgpu";

function CanvasInit() {
  return (
    <>
      <Leva collapsed={true} />
      <Canvas
        camera={{ position: [0, 12, 12], fov: 50 }}
        shadows="soft"
        gl={async (props) => {
          const renderer = new WebGPURenderer(props as never);
          await renderer.init();
          return renderer as never;
        }}
      >
        <Suspense>
          <CanvasContent />
        </Suspense>
      </Canvas>
    </>
  );
}

export default CanvasInit;
