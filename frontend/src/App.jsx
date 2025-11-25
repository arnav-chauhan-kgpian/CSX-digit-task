import { useState, useEffect } from "react";
import { auth, signInWithGoogle, logout } from "./firebase";
import { onAuthStateChanged } from "firebase/auth";

// IMPORTANT: This assumes your backend is running on port 8000
const API_URL = "http://127.0.0.1:8000"; 

function App() {
  const [user, setUser] = useState(null);
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    onAuthStateChanged(auth, (u) => setUser(u));
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImage(file);
      setPreview(URL.createObjectURL(file));
      setResult(null);
    }
  };

  const handleUpload = async () => {
    if (!image) return;
    setLoading(true);
    
    const formData = new FormData();
    formData.append("file", image);

    try {
      const response = await fetch(`${API_URL}/predict`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      setResult(data.digit);
    } catch (error) {
      console.error("Error:", error);
      alert("Failed to connect to backend. Is it running?");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4">
      <div className="bg-white p-8 rounded-xl shadow-2xl w-full max-w-md">
        <h1 className="text-3xl font-bold text-center mb-6 text-gray-800">Digit Recognizer</h1>

        {/* Authentication Section */}
        {!user ? (
          <div className="text-center">
            <p className="mb-4 text-gray-600">Please login to use the AI.</p>
            <button 
              onClick={signInWithGoogle}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex justify-between items-center border-b pb-4">
              <span className="text-sm text-gray-500">Welcome, {user.displayName}</span>
              <button onClick={logout} className="text-red-500 text-sm hover:underline">Logout</button>
            </div>

            {/* Drag and Drop / File Input */}
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:bg-gray-50 transition cursor-pointer relative">
              <input 
                type="file" 
                accept="image/*"
                onChange={handleFileChange} 
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              {preview ? (
                <img src={preview} alt="Preview" className="mx-auto h-40 object-contain" />
              ) : (
                <div className="text-gray-400">
                  <p>Drag & Drop or Click to Upload</p>
                  <p className="text-xs mt-2">(Write a digit on paper and upload)</p>
                </div>
              )}
            </div>

            {/* Analyze Button */}
            <button 
              onClick={handleUpload}
              disabled={!image || loading}
              className={`w-full py-3 rounded-lg font-bold text-white transition ${
                !image ? "bg-gray-300 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700"
              }`}
            >
              {loading ? "Analyzing..." : "Identify Digit"}
            </button>

            {/* Result Display */}
            {result !== null && (
              <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg text-center">
                <p className="text-gray-600 uppercase text-xs font-bold tracking-wider">Prediction</p>
                <p className="text-5xl font-extrabold text-green-600 mt-2">{result}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;