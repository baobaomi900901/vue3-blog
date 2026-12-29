export const groundY = -0.387

// The cabinet, wall and stage share the same rear-left corner in world space.
export const bookcaseAngle = 0.36
export const wallFoldX = -3.75
export const wallOffset = (x) => Math.max(0, wallFoldX - x) * Math.tan(bookcaseAngle)
