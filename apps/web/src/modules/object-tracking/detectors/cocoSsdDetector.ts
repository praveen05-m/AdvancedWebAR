import type { ObjectDetectorBackend, RawObjectDetection } from '../types';

/**
 * Common physical objects reliably present in the validated COCO-SSD 80-class vocabulary.
 * Displayed transparently in the UI so unsupported objects are never falsely promised.
 */
export const FEATURED_COCO_CLASSES = [
  'cup',
  'bottle',
  'cell phone',
  'laptop',
  'keyboard',
  'mouse',
  'book',
  'chair',
  'potted plant',
  'clock',
  'backpack',
  'tv',
  'remote',
  'scissors',
  'dining table',
] as const;

interface CocoSsdModelLike {
  detect(
    img: HTMLVideoElement,
    maxNumBoxes?: number,
    minScore?: number,
  ): Promise<
    Array<{
      bbox: [number, number, number, number];
      class: string;
      score: number;
    }>
  >;
  dispose?: () => void;
}

/**
 * Browser-side pretrained neural network object detector using TensorFlow.js
 * and MobileNetV2-SSD (`@tensorflow-models/coco-ssd`).
 * Lazy-loaded dynamically when the user starts Object Tracking so initial
 * bundle load stays fast.
 */
export class CocoSsdDetector implements ObjectDetectorBackend {
  readonly id = 'tfjs-coco-ssd';
  readonly label = 'TensorFlow.js COCO-SSD (MobileNetV2)';
  readonly supportedClasses = FEATURED_COCO_CLASSES;

  private model: CocoSsdModelLike | null = null;

  async initialize(): Promise<{ runtimeBackend: string }> {
    const tf = await import('@tensorflow/tfjs');
    try {
      await tf.setBackend('webgl');
    } catch {
      await tf.setBackend('cpu');
    }
    await tf.ready();

    const cocoSsd = await import('@tensorflow-models/coco-ssd');
    this.model = (await cocoSsd.load({
      base: 'lite_mobilenet_v2',
    })) as CocoSsdModelLike;

    return {
      runtimeBackend: tf.getBackend() || 'unknown',
    };
  }

  async detect(video: HTMLVideoElement): Promise<RawObjectDetection[]> {
    if (!this.model) {
      return [];
    }
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) {
      return [];
    }

    const predictions = await this.model.detect(video, 8, 0.45);
    return predictions.map((pred) => {
      const [px, py, pw, ph] = pred.bbox;
      return {
        className: pred.class,
        confidence: pred.score,
        bbox: [
          Math.max(0, Math.min(1, px / width)),
          Math.max(0, Math.min(1, py / height)),
          Math.max(0, Math.min(1, pw / width)),
          Math.max(0, Math.min(1, ph / height)),
        ],
      };
    });
  }

  dispose(): void {
    try {
      this.model?.dispose?.();
    } catch {
      // Ignore cleanup errors.
    }
    this.model = null;
  }
}
