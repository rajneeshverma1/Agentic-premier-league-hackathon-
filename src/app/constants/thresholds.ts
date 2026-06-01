/**
 * Standard expected ranges and ICC limits for biomechanical telemetry.
 */
export const BIOMECHANICAL_THRESHOLDS = {
  FAST_BOWLING: {
    ELBOW_FLEXION_MAX: 15, // ICC Legal Limit in degrees
    KNEE_BRACING_MIN: 160,
    KNEE_BRACING_MAX: 180,
    TORSO_LATERAL_MIN: 20,
    TORSO_LATERAL_MAX: 30
  },
  BATTING: {
    ELBOW_ANGLE_MIN: 65,
    ELBOW_ANGLE_MAX: 100,
    KNEE_STRIDE_MIN: 115,
    KNEE_STRIDE_MAX: 145
  }
};
