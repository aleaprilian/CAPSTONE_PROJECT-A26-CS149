# Jalankan di Colab SETELAH training selesai (model PyTorch bernama `model`, daftar kelas `classes`).
import json, torch

KATEGORI_RESMI = ["Blouse", "Cardigan", "Kemeja", "Dress", "Jaket", "Rok", "Celana"]
assert set(classes) <= set(KATEGORI_RESMI), f"Nama kelas harus bagian dari kamus tim: {classes}"

model = model.to("cpu").eval()
torch.onnx.export(
    model, torch.randn(1, 3, 224, 224), "clothing_cv.onnx",
    input_names=["input"], output_names=["logits"], opset_version=17,
    dynamic_axes={"input": {0: "batch"}, "logits": {0: "batch"}},
)
json.dump(list(classes), open("labels.json", "w"), ensure_ascii=False)  # urutan = indeks output model

# Cek: hasil ONNX harus sama dengan PyTorch
import numpy as np, onnxruntime as ort
x = torch.randn(1, 3, 224, 224)
a = model(x).detach().numpy()
b = ort.InferenceSession("clothing_cv.onnx", providers=["CPUExecutionProvider"]).run(None, {"input": x.numpy()})[0]
print("selisih maks:", float(np.abs(a - b).max()))   # harus < 1e-3

from google.colab import files
files.download("clothing_cv.onnx"); files.download("labels.json")
