import type { Metadata } from 'next'
import InfoPage from '../info-page'

export const metadata: Metadata = { title: 'Terms and responsible use | Socifer', description: 'Prices, estimates, drinking responsibly and image credits.' }

export default function TermsPage() {
  return <InfoPage title="Terms and responsible use">
    <h2>Prices and quantities</h2>
    <p>Socifer doesn’t sell or deliver alcohol. Jaipur prices and quantities are estimates. Confirm availability and prices independently.</p>
    <h2>Drinking responsibly</h2>
    <p>Follow local drinking-age requirements. A shopping estimate is not a drinking target. Never drink and drive.</p>
    <h2>Recipes</h2>
    <p>Check ingredients and allergens before serving.</p>
    <h2>Images</h2>
    <p>Bottle pictures show the brands’ own labels. Those names and labels belong to the brands, and the bottle you buy may look different.</p>
    <p>Drink images are illustrative. Photo credits are on the recipe pages. Party planner photo by <a href="https://unsplash.com/photos/champagne-pouring-into-celebration-flutes-xzKtOI1Cnxo">Alexander Naglestad</a>, Unsplash. Orange by <a href="https://commons.wikimedia.org/wiki/File:Orange_Sliced_White_Background.jpg">AGermanBeck</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0">CC BY-SA 4.0</a>, and lemon by <a href="https://commons.wikimedia.org/wiki/File:Strawberry_salad_ingredients_strawberries_sliced_cucumber_lemon_wedges_almonds_nuts_fruit_(28769513975).jpg">Personal Creations</a>, <a href="https://creativecommons.org/licenses/by/2.0">CC BY 2.0</a>, both cropped. Other fruit photos from Burst.</p>
  </InfoPage>
}
