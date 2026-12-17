import { imageUrl } from '../utils/image';
import CropPicture from './CropPicture';

/** The small picture of a cart or order line. A customer's own photo shows only the part that will be printed. */
export default function LineImage({ line, alt = '', width = 240, className = 'h-24 w-[4.5rem]' }) {
  const { image, crop } = line;
  const wide = crop && (crop.w * (crop.rotate % 180 ? crop.photoH : crop.photoW)) / (crop.h * (crop.rotate % 180 ? crop.photoW : crop.photoH));
  return (
    <div className={`flex shrink-0 items-center justify-center ${className}`}>
      {crop ? (
        <div className={`relative overflow-hidden bg-line shadow-paper ${wide > 0.75 ? 'w-full' : 'h-full'}`} style={{ aspectRatio: wide }}>
          <CropPicture src={imageUrl(image, width * 2)} crop={crop} alt={alt} />
        </div>
      ) : (
        <img src={imageUrl(image, width)} alt={alt} className="max-h-full max-w-full object-contain shadow-paper" />
      )}
    </div>
  );
}
