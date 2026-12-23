import { useState } from "react";
import { useGetFeaturesQuery } from "../api";
import { smallPhoto } from "../lib/photo";

export default function PhotoField({ current, onChange }) {
  const { data: features } = useGetFeaturesQuery();
  const [preview, setPreview] = useState(current);
  const [problem, setProblem] = useState("");
  if (!features?.photoUpload) return null;

  const choose = async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    try {
      const photo = await smallPhoto(file);
      setProblem("");
      setPreview(photo);
      onChange(photo);
    } catch {
      setProblem("This file is not a photo we can read. Try a JPG or PNG.");
    }
  };

  return (
    <div className="field photo-field">
      {preview && <img src={preview} alt="" width="64" height="64" />}
      <label>
        Photo (optional)
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={choose} />
      </label>
      {problem && <p className="form-error" role="alert">{problem}</p>}
    </div>
  );
}
