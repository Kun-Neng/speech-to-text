# vLLM + Gemma 4 音訊相依套件
FROM vllm/vllm-openai:gemma4
# 官方映像不含音訊相依套件；--no-deps 避免升級 transformers 破壞 gemma4 支援
RUN pip install --no-deps av resampy scipy soundfile "mistral_common[audio]"
