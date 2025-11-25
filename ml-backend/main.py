from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import torch
import torch.nn as nn
from torchvision import transforms
from PIL import Image, ImageOps
import io
import boto3
import os
from dotenv import load_dotenv # <--- NEW IMPORT

# Load environment variables from .env file
load_dotenv()

# --- ARCHITECTURE (Must match training script) ---
class SimpleCNN(nn.Module):
    def __init__(self):
        super(SimpleCNN, self).__init__()
        self.conv1 = nn.Conv2d(1, 32, kernel_size=3, padding=1)
        self.relu1 = nn.ReLU()
        self.pool1 = nn.MaxPool2d(kernel_size=2, stride=2)
        self.conv2 = nn.Conv2d(32, 64, kernel_size=3, padding=1)
        self.relu2 = nn.ReLU()
        self.pool2 = nn.MaxPool2d(kernel_size=2, stride=2)
        self.flatten = nn.Flatten()
        self.fc1 = nn.Linear(64 * 7 * 7, 128)
        self.relu3 = nn.ReLU()
        self.fc2 = nn.Linear(128, 10) 

    def forward(self, x):
        x = self.pool1(self.relu1(self.conv1(x)))
        x = self.pool2(self.relu2(self.conv2(x)))
        x = self.flatten(x)
        x = self.relu3(self.fc1(x))
        x = self.fc2(x)
        return x

app = FastAPI()

# Allow CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load Model
model = SimpleCNN()
try:
    model.load_state_dict(torch.load("mnist_cnn.pth", map_location=torch.device('cpu')))
    model.eval()
except:
    print("WARNING: mnist_cnn.pth not found.")

# --- SECURE AWS CONFIG ---
# This now looks for variables in your OS or .env file
AWS_ACCESS_KEY = os.getenv("AWS_ACCESS_KEY")
AWS_SECRET_KEY = os.getenv("AWS_SECRET_KEY")
AWS_BUCKET = os.getenv("AWS_BUCKET")
AWS_REGION = os.getenv("AWS_REGION", "us-east-1") # Default to us-east-1 if missing

s3 = boto3.client(
    's3', 
    aws_access_key_id=AWS_ACCESS_KEY, 
    aws_secret_access_key=AWS_SECRET_KEY,
    region_name=AWS_REGION
)

def process_image(image_bytes):
    transform = transforms.Compose([
        transforms.Resize((28, 28)),
        transforms.ToTensor(),
        transforms.Normalize((0.1307,), (0.3081,))
    ])
    img = Image.open(io.BytesIO(image_bytes)).convert('L')
    img = ImageOps.invert(img)
    return transform(img).unsqueeze(0)

@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    contents = await file.read()
    
    # 1. AWS Upload (Bonus)
    if AWS_ACCESS_KEY and AWS_SECRET_KEY: # Only run if keys exist
        try:
            s3.put_object(Bucket=AWS_BUCKET, Key=f"uploads/{file.filename}", Body=contents)
        except Exception as e:
            print(f"AWS Upload Error: {e}")
    else:
        print("AWS Keys not found, skipping upload.")

    # 2. Inference
    tensor = process_image(contents)
    with torch.no_grad():
        output = model(tensor)
        pred = torch.argmax(output, dim=1).item()
        
    return {"digit": pred}