"""Export the experimental detector in an isolated ML environment."""
import argparse
import shutil
from pathlib import Path

import numpy as np
import onnxruntime
from ultralytics import YOLOWorld


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--weights", default="yolov8s-worldv2.pt")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    model = YOLOWorld(args.weights)
    model.set_classes(["guinea pig"])
    artifact = Path(model.export(format="onnx", imgsz=640, batch=1, dynamic=False,
                                 nms=False, opset=17, device="cpu"))
    session = onnxruntime.InferenceSession(str(artifact), providers=["CPUExecutionProvider"])
    inputs = session.get_inputs()
    if len(inputs) != 1 or inputs[0].shape != [1, 3, 640, 640]:
        raise RuntimeError("El ONNX debe aceptar solo una imagen RGB de 640 × 640.")
    predictions, = session.run(None, {inputs[0].name: np.full((1, 3, 640, 640), 114 / 255, dtype=np.float32)})
    if predictions.shape != (1, 5, 8400) or predictions.dtype != np.float32:
        raise RuntimeError(f"Salida ONNX inesperada: {predictions.shape} ({predictions.dtype}).")
    scores = predictions[:, 4]
    if not np.isfinite(predictions).all() or scores.min() < 0 or scores.max() > 1:
        raise RuntimeError("El ONNX no devolvió coordenadas y probabilidades válidas.")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(artifact, args.output)
    print(f"{args.output}: {args.output.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
