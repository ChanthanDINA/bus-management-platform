# Data Science starter

The first baseline is route-level daily passenger demand forecasting. It uses a chronological 80/20 holdout and reports MAE. The bundled CSV is synthetic sample data for pipeline validation, not actual operator demand. Replace it with cleaned historical trip/booking counts before evaluating or using forecasts operationally.

```powershell
py -m venv .venv-ds
.\.venv-ds\Scripts\Activate.ps1
pip install -r data-science/requirements.txt
python data-science/demand_forecast/train_baseline.py
```

Next model candidates: route/time demand forecasting, seat no-show propensity, maintenance anomaly detection. Do not deploy automated pricing or safety-critical driver decisions from these starter models.
