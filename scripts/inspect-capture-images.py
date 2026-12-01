"""Decode evidence images, not just their headers. No image modification."""
import hashlib
import io
import json
import sys
from pathlib import Path
from PIL import Image, ImageStat

site_evidence = '--site-evidence' in sys.argv
results = []
for filename in json.load(sys.stdin):
    try:
        image_source = io.BytesIO(Path(filename).read_bytes()) if site_evidence else filename
        with Image.open(image_source) as check:
            check.verify()
        with Image.open(image_source) as picture:
            picture.load()
            if picture.format not in ('PNG', 'JPEG', 'WEBP'):
                raise ValueError('Only PNG, JPEG and WebP screenshots are accepted')
            if min(picture.size) < 32:
                raise ValueError('Screenshot is too small')
            rgba = picture.convert('RGBA')
            pixels = rgba.tobytes()
            result = {'file': filename, 'valid': True, 'format': picture.format,
                      'width': picture.width, 'height': picture.height,
                      'pixelDigest': hashlib.sha256(str(picture.size).encode() + pixels).hexdigest()}
            if site_evidence:
                if getattr(picture, 'n_frames', 1) != 1:
                    raise ValueError('Only static site screenshots are accepted')
                # Transparent pixels contribute the page background, not hidden RGB values.
                if rgba.getchannel('A').getextrema() != (255, 255):
                    rgba = Image.alpha_composite(Image.new('RGBA', picture.size, 'white'), rgba)
                    result['pixelDigest'] = hashlib.sha256(str(picture.size).encode() + rgba.tobytes()).hexdigest()
                result['lumaStdDev'] = ImageStat.Stat(rgba.convert('L')).stddev[0]
                result['sha256'] = hashlib.sha256(image_source.getbuffer()).hexdigest()
            results.append(result)
    except Exception as error:
        results.append({'file': filename, 'valid': False, 'error': str(error)})
print(json.dumps(results))
