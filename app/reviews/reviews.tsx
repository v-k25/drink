import { StarIcon } from '../icons'
import finder from '../find-my-drink/finder.module.css'
import { ReviewButton } from './review-form'
import { average, type Review, type Target } from './rules'
import styles from './reviews.module.css'

const SHOWN = 5
const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

const Stars = ({ rating }: { rating: number }) => <span className={styles.row}>
  {[1, 2, 3, 4, 5].map(n => <StarIcon key={n} size={16} data-on={n <= rating || undefined} />)}<span className={finder.srOnly}>{rating} out of 5 stars</span>
</span>
const List = ({ reviews }: { reviews: readonly Review[] }) => <ul className={styles.list}>{reviews.map(({ id, name, rating, comment, date }) => <li key={id}>
  <p className={styles.by}><b>{name}</b><Stars rating={rating} /><time dateTime={date}>{day.format(new Date(date))}</time></p>
  {comment && <p className={styles.comment}>{comment}</p>}
</li>)}</ul>

// A drink's approved reviews and the button to add one. On a bottle's page and a recipe's page.
export function Reviews({ target, name, reviews }: { target: Target; name: string; reviews: Review[] | null }) {
  return <section id="reviews" className={`${finder.kindGroup} ${styles.reviews}`} aria-labelledby="reviews-title">
    <div className={styles.head}>
      <h2 id="reviews-title">Reviews</h2>
      {!!reviews?.length && <p className={styles.average}><StarIcon size={18} data-on="" /><b>{average(reviews)}</b><span className={finder.srOnly}> out of 5, </span> <span>({reviews.length}<span className={finder.srOnly}> {reviews.length === 1 ? 'review' : 'reviews'}</span>)</span></p>}
      <ReviewButton target={target} name={name} />
    </div>
    {!reviews ? <p className={finder.hint}>Reviews aren’t loading right now.</p> : !reviews.length ? <p className={finder.hint}>No reviews yet.</p> : <>
      <List reviews={reviews.slice(0, SHOWN)} />
      {reviews.length > SHOWN && <details className={styles.more}><summary>{reviews.length - SHOWN} more</summary><List reviews={reviews.slice(SHOWN)} /></details>}
    </>}
  </section>
}
