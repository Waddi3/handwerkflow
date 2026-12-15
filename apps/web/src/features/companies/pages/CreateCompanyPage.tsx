import { CompanyForm } from '../components/CompanyForm'
import { PageHeader } from '../components/CompanyUi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'

export default function CreateCompanyPage() {
  const copy = useCompanyCopy()
  return (
    <>
      <PageHeader title={copy.createCompany} description={copy.createDescription} />
      <CompanyForm />
    </>
  )
}
