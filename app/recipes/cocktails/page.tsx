import Collection from '../collection'

export const metadata = {
  title: 'Easy cocktail recipes with 3 ingredients or fewer | Socifer',
  description: 'Make simple cocktails at home with two or three ingredients. Compare measures for a Mimosa, Gimlet, Cuba Libre and more, then follow the steps.',
}

export default function Cocktails() {
  return <Collection type="cocktail" />
}
