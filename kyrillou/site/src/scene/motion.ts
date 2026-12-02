// The "Pause motion" preference (MotionToggle): a class on <html>, read every frame by the scenes,
// plus an event for listeners that are not on a frame loop (the ambient video).
export const MOTION_EVENT = 'kyrillou:motion'
export const motionPaused = () => document.documentElement.classList.contains('motion-paused')
