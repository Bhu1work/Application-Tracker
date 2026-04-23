# Resource tuning (this machine)

These notes are based on **hardware detected on the host that runs Docker** (April 2026):

| Component | Detected |
|-----------|----------|
| System | Dell OptiPlex 5050 |
| CPU | Intel Core **i7-6700** (4 cores / 8 threads, up to ~3.4 GHz) |
| RAM | **~16 GB** total |
| GPU | **Intel HD Graphics 530** (integrated, ~1 GB shared) — **no NVIDIA CUDA** |
| OS | Windows 10 / 11 (build 26200) |

## What we changed for this profile

1. **Default Ollama model: `phi3`**  
   With Postgres, Redis, backend, frontend, and the OS, a **~4 GB+** model (e.g. full `llama3.2` variants) can push the machine into swap and slow everything. **`phi3`** is much lighter and still usable for email parsing and short insights.

2. **CPU inference only**  
   Do **not** enable the NVIDIA GPU block in `docker-compose.yml` — this PC has no discrete NVIDIA GPU for Ollama. Expect LLM calls to be **slower** than on a GPU box; sync + keyword fallback still work.

3. **Ollama container limits**  
   `docker-compose.yml` caps Ollama memory and limits loaded models so one bad pull doesn’t starve the rest of the stack.

4. **Optional upgrades on this hardware**  
   - If parsing quality feels weak, try **`llama3.2`** (pull when nothing else is running, watch RAM in Task Manager).  
   - Avoid **`llama3.1:8b`** on 16 GB with the full Docker stack unless you stop other heavy services.

## Commands

```bash
docker exec -it ollama ollama pull phi3
# Optional later (heavier):
# docker exec -it ollama ollama pull llama3.2
```

Override anytime in `.env`:

```env
OLLAMA_MODEL=phi3
```
