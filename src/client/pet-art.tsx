/** 真实桌宠、设置和菜单共用原有吧唧球结构。所有角色特征由 data-ball 选择。 */
import type { PetBall, PetMotion } from './preferences.ts'
import type { PetState } from './pet-state.ts'
import styles from './pet.module.css'

type ArtProps = {
  ball: PetBall
  look?: readonly ((el: HTMLElement | null) => void)[]
}

export function PetBody({ look }: ArtProps) {
  return (
    <span className={styles.body} aria-hidden="true">
      <span className={styles.aura} />
      <span className={styles.sheen} />
      <span className={styles.rim} />
      <span className={styles.face}>
        {[styles.eyeLeft, styles.eyeRight].map((eye, index) => (
          <span className={eye} key={index}>
            <span className={styles.pupil} ref={look?.[index * 3]} />
            <span className={styles.glint} ref={look?.[index * 3 + 1]} />
            <span className={styles.glintDot} ref={look?.[index * 3 + 2]} />
            <span className={styles.dizzyX} />
          </span>
        ))}
        <span className={styles.blushLeft} />
        <span className={styles.blushRight} />
        <span className={styles.mouth}><span className={styles.tongue} /></span>
      </span>
      <span className={styles.sweat} />
    </span>
  )
}

export function PetPortrait({ ball, state = 'resting', motion = 'off' }: {
  ball: PetBall
  state?: PetState
  motion?: PetMotion
}) {
  return (
    <span className={styles.pet + ' ' + styles.portrait} data-ball={ball} data-state={state} data-motion={motion} aria-hidden="true">
      <span className={styles.motion}><PetBody ball={ball} /></span>
      <span className={styles.sparkles}>
        <span className={styles.sparkle}>✦</span><span className={styles.sparkle}>✧</span><span className={styles.sparkle}>✦</span>
      </span>
      <span className={styles.zzz}>z z</span>
      <span className={styles.shadow} />
    </span>
  )
}
