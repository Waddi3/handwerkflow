import { CompanyForm } from '../components/CompanyForm'
import { PageHeader, RemotePanel } from '../components/CompanyUi'
import { useCompanyCopy } from '../hooks/useCompanyCopy'
import { usePlatformCompany } from '../hooks/usePlatformCompany'

export default function EditCompanyPage() {
  const copy = useCompanyCopy()
  const { resource, reload } = usePlatformCompany()
  return (
    <>
      <PageHeader title={copy.editCompany} />
      <RemotePanel resource={resource} retry={reload}>
        {(company) => <CompanyForm key={company.id} company={company} />}
      </RemotePanel>
    </>
  )
}
