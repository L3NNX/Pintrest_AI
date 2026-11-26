export function PrintPair({ images }: { images: [string, string] }) {
  return (
    <div className="print-pair" aria-hidden="true">
      {images.map((image, index) => <img key={index} src={image} alt="" />)}
    </div>
  );
}
