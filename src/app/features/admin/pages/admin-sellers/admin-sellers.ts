import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../../../../core/config/api.config';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';

import {
  Component,
  OnInit,
  ChangeDetectorRef,
  DestroyRef,
  inject
} from '@angular/core';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { finalize, forkJoin, catchError, of } from 'rxjs';

import {
  AdminSellersService,
  SellerApplication
} from '../../services/admin-sellers.service';

@Component({
  selector: 'app-admin-sellers',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin-sellers.html',
  styleUrl: './admin-sellers.css'
})
export class AdminSellers implements OnInit {

  private readonly sellerService =
    inject(AdminSellersService);

  private readonly cdr =
    inject(ChangeDetectorRef);

  private readonly destroyRef =
    inject(DestroyRef);

  private http = inject(HttpClient);
  details: Record<string, { kyc: Record<string, string | boolean> | null; docs: {kind:string;status:string;reason?:string;contentType?:string}[]; loading:boolean; error:string; busy:boolean }> = {};
  readonly sections = [
    {title:'Business information', fields:[['storeName','Store name'],['ownerName','Owner / representative'],['businessType','Business type']]},
    {title:'Identity and tax details', fields:[['pan','PAN reference'],['identityMethod','Identity method'],['aadhaarLast4','Aadhaar reference'],['gstStatus','GST status'],['gstin','GSTIN'],['enrolment','GST enrolment'],['licenceReference','Licence reference']]},
    {title:'Bank details', fields:[['bankName','Bank name'],['accountHolder','Account holder'],['accountLast4','Account reference'],['ifsc','IFSC']]}
  ];
  isIndia(seller: SellerApplication): boolean { return ['india','in'].includes((seller.country || '').trim().toLowerCase()); }
  fieldValue(kyc: Record<string,string|boolean>, key:string): string {
    const value = String(kyc[key] ?? '');
    if (!value) return '—';
    if (['pan','aadhaarLast4','accountLast4'].includes(key)) return '••••••' + value.slice(-4);
    return value;
  }
  loadDetails(id:string): void {
    const state: (typeof this.details)[string] = {
      kyc: null, docs: [], loading: true, error: '', busy: false
    };
    this.details[id] = state;
    forkJoin({
      kyc:this.http.get<{kyc: Record<string,string|boolean>|null}>(`${API_BASE_URL}/admin/sellers/${id}/kyc`).pipe(catchError(e=>{state.error += `KYC request failed (HTTP ${e.status}). `;return of({kyc:null});})),
      docs:this.http.get<typeof state.docs>(`${API_BASE_URL}/seller-documents/admin/${id}`).pipe(catchError(e=>{state.error += `Documents request failed (HTTP ${e.status}).`;return of([] as typeof state.docs);}))
    }).pipe(takeUntilDestroyed(this.destroyRef),finalize(()=>{state.loading=false;this.cdr.markForCheck();})).subscribe({
      next:r=>{state.kyc=r.kyc.kyc;state.docs=r.docs;},error:()=>{state.error='Unable to load application details. Refresh to retry.';}
    });
  }
  approvalBlocker(seller: SellerApplication): string {
    if (!this.isIndia(seller)) return '';
    const d = this.details[seller.id];
    if (!d || d.loading || d.busy) return 'Loading or reviewing application details.';
    if (d.error) return d.error;
    if (!d.kyc || d.kyc['accepted'] !== true) return 'KYC details and declaration are required.';
    const required = ['pan','identity','bank','address'];
    if (d.kyc['gstStatus'] === 'Unregistered') return 'Tax eligibility must be reviewed before activation.';
    if (['Regular','Composition','Enrolment'].includes(String(d.kyc['gstStatus']))) required.push('gst');
    if (d.kyc['licenceReference']) required.push('licence');
    const missing = required.filter(k => !d.docs.some(doc => doc.kind === k && doc.status === 'Accepted'));
    return missing.length ? 'Accept required documents: ' + missing.join(', ') : '';
  }
  private sanitizer = inject(DomSanitizer);
  preview: {kind:string; url:string; safe:SafeResourceUrl; image:boolean}|null = null;
  previewLoading = false;
  previewError = '';
  private previewGeneration = 0;
  documentLabel(kind:string): string { return ({pan:'PAN proof',identity:'Identity proof',gst:'GST / enrolment proof',bank:'Bank proof',address:'Business address proof',licence:'Business licence'} as Record<string,string>)[kind] || kind; }
  closePreview(): void {
    this.previewGeneration++;
    if(this.preview) URL.revokeObjectURL(this.preview.url);
    this.preview=null; this.previewLoading=false; this.previewError=''; this.cdr.markForCheck();
  }
  viewDocument(id:string, doc:{kind:string;contentType?:string}): void {
    this.closePreview(); const generation=this.previewGeneration;
    this.previewLoading=true;
    this.http.get(`${API_BASE_URL}/seller-documents/admin/${id}/${doc.kind}`,{responseType:'blob'}).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:blob=>{if(generation!==this.previewGeneration)return;
        const mime=doc.contentType || '';
        if(!['application/pdf','image/jpeg','image/png'].includes(mime)){this.previewError='Unsupported preview format.';this.previewLoading=false;this.cdr.markForCheck();return;}
        const url=URL.createObjectURL(new Blob([blob],{type:mime}));
        this.preview={kind:doc.kind,url,safe:this.sanitizer.bypassSecurityTrustResourceUrl(url),image:mime.startsWith('image/')};this.previewLoading=false;this.cdr.markForCheck();},
      error:e=>{if(generation!==this.previewGeneration)return;this.previewLoading=false;this.previewError=`Preview failed (HTTP ${e.status}).`;this.cdr.markForCheck();}
    });
  }
  replacement: {id:string;kind:string}|null=null;
  replacementReason='';
  requestReplacement(id:string,kind:string):void {this.replacement={id,kind};this.replacementReason='';}
  confirmReplacement():void {if(!this.replacement||!this.replacementReason.trim())return;const {id,kind}=this.replacement;this.reviewDoc(id,kind,false,this.replacementReason);this.replacement=null;}
  download(id:string,kind:string): void {
    const state=this.details[id];
    this.http.get(`${API_BASE_URL}/seller-documents/admin/${id}/${kind}`,{observe:'response',responseType:'blob'}).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:r=>{if(!r.body)return;const url=URL.createObjectURL(r.body);const a=document.createElement('a');a.href=url;const header=r.headers.get('Content-Disposition')||'';a.download=header.match(/filename="?([^";]+)"?/)?.[1]||kind;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},error:()=>{state.error='Download failed.';this.cdr.markForCheck();}});
  }
  reviewDoc(id:string,kind:string,accept:boolean,reason:string): void {
    const state=this.details[id]; if(!state || state.busy)return;
    if(!accept && !reason.trim()){state.error='Enter a replacement reason.';return;}
    state.busy=true;state.error='';
    this.http.put(`${API_BASE_URL}/seller-documents/admin/${id}/${kind}`,{accept,reason:reason.trim()}).pipe(takeUntilDestroyed(this.destroyRef),finalize(()=>{state.busy=false;this.cdr.markForCheck();})).subscribe({next:()=>this.loadDetails(id),error:e=>state.error=e.error?.message||'Review failed.'});
  }
  expandedIds = new Set<string>();
  toggleSeller(seller: SellerApplication): void {
    if (this.expandedIds.has(seller.id)) {
      this.expandedIds.delete(seller.id);
      return;
    }
    this.expandedIds.add(seller.id);
    if (this.isIndia(seller) && !this.details[seller.id]) this.loadDetails(seller.id);
  }
  collapseAll(): void { this.expandedIds.clear(); }
  applications: SellerApplication[] = [];

  loading = false;
  processing = false;

  errorMessage = '';
  successMessage = '';

  selectedStatus = 'All';

  page = 1;
  pageSize = 10;
  totalCount = 0;

  rejectingSellerId: string | null = null;
  rejectionReason = '';

  readonly statuses = [
    'All',
    'Pending',
    'Approved',
    'Rejected',
    'Suspended'
  ];

  ngOnInit(): void {
    this.destroyRef.onDestroy(()=>this.closePreview());

    this.refreshApplications();
  }

  get totalPages(): number {
    return Math.max(
      1,
      Math.ceil(this.totalCount / this.pageSize)
    );
  }

  readonly summaryStatuses = ['All', 'Pending', 'Approved', 'Rejected', 'Suspended'] as const;
  summaryCounts: Record<string, number | null> = {};
  summaryLoading = false;
  summaryError = false;

  loadSummary(): void {
    if (this.summaryLoading) return;
    this.summaryLoading = true;
    this.summaryError = false;
    this.summaryCounts = {};
    forkJoin(this.summaryStatuses.map(status =>
      this.sellerService.getApplications(status, 1, 1).pipe(
        catchError(() => of(null))
      )
    )).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { this.summaryLoading = false; this.cdr.markForCheck(); })
    ).subscribe(results => {
      this.summaryStatuses.forEach((status, index) => {
        const count = results[index]?.totalCount;
        this.summaryCounts[status] = typeof count === 'number' ? count : null;
      });
      this.summaryError = this.summaryStatuses.some(status => this.summaryCounts[status] === null);
      this.cdr.markForCheck();
    });
  }

  refreshApplications(): void {
    this.loadSummary();
    this.loadApplications();
  }

  // LOAD SELLER APPLICATIONS

  loadApplications(): void {

    if (this.loading) return;

    this.loading = true;
    this.errorMessage = '';

    this.cdr.markForCheck();

    console.log('Loading seller applications', {
      status: this.selectedStatus,
      page: this.page,
      pageSize: this.pageSize
    });

    this.sellerService
      .getApplications(
        this.selectedStatus,
        this.page,
        this.pageSize
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: (response) => {

          this.applications =
            Array.isArray(response?.items)
              ? response.items
              : [];

          this.details = {};
          this.collapseAll();
          this.rejectingSellerId = null;
          this.rejectionReason = '';
          this.totalCount =
            response?.totalCount ?? 0;

          this.page =
            response?.page ?? this.page;

          console.log(
            'Applications loaded:',
            this.applications.length
          );

          this.cdr.markForCheck();
        },

        error: (error) => {

          console.error(
            'Failed to load seller applications:',
            error
          );

          this.applications = [];
          this.totalCount = 0;

          this.errorMessage =
            error?.error?.message ||
            'Unable to load seller applications. Please try again.';

          this.cdr.markForCheck();
        }
      });
  }

  // STATUS FILTER

  onStatusChange(status: string): void {

    if (this.loading || this.processing) return;

    this.selectedStatus = status;
    this.page = 1;

    this.loadApplications();
  }

  // PAGINATION

  previousPage(): void {

    if (
      this.page > 1 &&
      !this.loading &&
      !this.processing
    ) {
      this.page--;

      this.loadApplications();
    }
  }

  nextPage(): void {

    if (
      this.page < this.totalPages &&
      !this.loading &&
      !this.processing
    ) {
      this.page++;

      this.loadApplications();
    }
  }

  // APPROVE SELLER

  approveSeller(seller: SellerApplication): void {

    if (this.processing || this.loading) return;

    if (this.approvalBlocker(seller)) return;

    if (!seller?.id) {
      this.errorMessage = 'Invalid seller application.';
      this.cdr.markForCheck();
      return;
    }

    const confirmed = window.confirm(
      `Approve ${seller.businessName} as a ShopSphere seller?`
    );

    if (!confirmed) return;

    this.processing = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.cdr.markForCheck();

    this.sellerService
      .approve(seller.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.processing = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: () => {

          this.successMessage =
            `${seller.businessName} has been approved successfully.`;

          this.refreshApplications();

          this.cdr.markForCheck();
        },

        error: (error) => {

          console.error(
            'Seller approval failed:',
            error
          );

          this.errorMessage =
            error?.error?.message ||
            'Unable to approve this seller.';

          this.cdr.markForCheck();
        }
      });
  }

  // START REJECTION

  startReject(seller: SellerApplication): void {

    if (this.processing || this.loading) return;

    this.rejectingSellerId = seller.id;
    this.rejectionReason = '';
    this.errorMessage = '';
    this.successMessage = '';

    this.cdr.markForCheck();
  }

  // CANCEL REJECTION

  cancelReject(): void {

    this.rejectingSellerId = null;
    this.rejectionReason = '';

    this.cdr.markForCheck();
  }

  // CONFIRM REJECTION

  confirmReject(seller: SellerApplication): void {

    if (this.processing || this.loading) return;

    const reason = this.rejectionReason.trim();

    if (!seller?.id) {

      this.errorMessage =
        'Invalid seller application.';

      this.cdr.markForCheck();

      return;
    }

    if (reason.length < 5) {

      this.errorMessage =
        'Please enter a rejection reason of at least 5 characters.';

      this.cdr.markForCheck();

      return;
    }

    this.processing = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.cdr.markForCheck();

    this.sellerService
      .reject(seller.id, reason)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.processing = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({

        next: () => {

          this.successMessage =
            `${seller.businessName} application has been rejected successfully.`;

          this.rejectingSellerId = null;
          this.rejectionReason = '';

          this.refreshApplications();

          this.cdr.markForCheck();
        },

        error: (error) => {

          console.error(
            'Seller rejection failed:',
            error
          );

          this.errorMessage =
            error?.error?.message ||
            'Unable to reject this seller application.';

          this.cdr.markForCheck();
        }
      });
  }

  // STATUS CSS CLASS

  getStatusClass(status: string): string {

    switch (String(status ?? '').toLowerCase()) {

      case 'approved':
        return 'status-approved';

      case 'rejected':
        return 'status-rejected';

      case 'suspended':
        return 'status-suspended';

      default:
        return 'status-pending';
    }
  }
}