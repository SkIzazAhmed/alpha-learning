import { Link } from 'react-router-dom'

export default function NotFound({ id }) {
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold">No station called {id}</h1>
      <p className="mt-4">
        <Link to="/" className="inline-flex min-h-11 items-center underline">
          Back to home
        </Link>
      </p>
    </main>
  )
}
