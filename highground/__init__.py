import os

# each pool worker otherwise reserves BLAS buffers for every core and Windows runs out of commit memory
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
