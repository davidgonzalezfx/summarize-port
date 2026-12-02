import styles from "@/components/jobs/indeterminate-bar.module.css"

/** A bar for work with no known length. It shows that work is under way, not how far along it is. */
export function IndeterminateBar() {
  return (
    <div className={styles.track} aria-hidden>
      <div className={styles.bar} />
    </div>
  )
}
