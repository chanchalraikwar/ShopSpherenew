
import {
  Component,
  OnInit,
  inject,
  signal,
  computed
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  AdminUsersService,
  AdminUser,
  UserRole
} from '../../services/admin-users';

@Component({
  selector: 'app-manage-users',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './manage-users.html',
  styleUrl: './manage-users.scss'
})
export class ManageUsers implements OnInit {

  private readonly adminUsersService =
    inject(AdminUsersService);

  readonly users = signal<AdminUser[]>([]);

  readonly loading = signal(false);
  readonly savingUserId = signal('');

  readonly errorMessage = signal('');
  readonly successMessage = signal('');

  readonly totalCount = signal(0);
  readonly page = signal(1);

  readonly pageSize = 10;

  readonly totalPages = computed(() =>
    Math.max(
      1,
      Math.ceil(this.totalCount() / this.pageSize)
    )
  );

  search = '';
  selectedRole = 'All';
  selectedStatus = 'All';
  stats = signal({total:0,customers:0,sellers:0,suspended:0});
  detail = signal<import('rxjs').ObservedValueOf<ReturnType<AdminUsersService['details']>> | null>(null);
  mode = signal<'create'|'edit'|null>(null);
  form = {displayName:'',email:'',password:''};
  editId = '';
  expandedId = signal<string | null>(null);
  detailLoading = signal(false);
  detailError = signal('');
  private detailRequest = 0;
  closePanel() {
    this.detailRequest++;
    this.expandedId.set(null); this.detail.set(null); this.mode.set(null);
    this.detailLoading.set(false); this.detailError.set(''); this.form.password = '';
  }
  startCreate() { this.closePanel(); this.form={displayName:'',email:'',password:''}; this.mode.set('create'); }
  startEdit(u:AdminUser) { if(this.savingUserId()) return; if(this.expandedId()===u.id && this.mode()==='edit') {this.closePanel(); return;} this.closePanel(); this.expandedId.set(u.id); this.editId=u.id; this.form={displayName:u.displayName,email:u.email,password:''}; this.mode.set('edit'); }
  view(u:AdminUser) {
    if(this.savingUserId()) return;
    if(this.expandedId()===u.id && this.mode()!=='edit') {this.closePanel(); return;}
    this.closePanel(); this.expandedId.set(u.id); this.detailLoading.set(true);
    const request = ++this.detailRequest;
    this.adminUsersService.details(u.id).subscribe({
      next:d=>{if(request===this.detailRequest){this.detail.set(d);this.detailLoading.set(false);}},
      error:e=>{if(request===this.detailRequest){this.detailError.set(e.error?.message || 'Unable to load details.');this.detailLoading.set(false);}}
    });
  }
  saveProfile() { if(this.savingUserId()) return; this.savingUserId.set('profile'); const request=this.mode()==='create'?this.adminUsersService.create(this.form):this.adminUsersService.edit(this.editId,this.form.displayName); request.subscribe({next:()=>{this.closePanel();this.savingUserId.set('');this.successMessage.set('User saved.');this.loadUsers();},error:e=>{this.savingUserId.set('');this.errorMessage.set(e.error?.message || 'Unable to save user. Check the form.');}}); }
  toggleStatus(u:AdminUser) { if(this.savingUserId() || !confirm(`${u.isActive?'Suspend':'Activate'} ${u.email}?`)) return; this.savingUserId.set(u.id);this.adminUsersService.status(u.id,!u.isActive).subscribe({next:()=>{this.savingUserId.set('');this.closePanel();this.successMessage.set('Account status updated.');this.loadUsers();},error:e=>{this.savingUserId.set('');this.errorMessage.set(e.error?.message || 'Unable to update status.');}}); }


  readonly roles: UserRole[] = [
    'Customer',
    'Seller'
  ];

  readonly selectedRoles =
    signal<Record<string, UserRole>>({});

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {

    if(this.loading()) return;
    this.closePanel();
    this.adminUsersService.stats().subscribe({next:s=>this.stats.set(s),error:()=>this.errorMessage.set("Unable to load user statistics.")});
    this.loading.set(true);
    this.errorMessage.set('');

    this.adminUsersService.getUsers(
      this.search,
      this.selectedRole,
      this.page(),
      this.pageSize, this.selectedStatus
    ).subscribe({

      next: response => {

        this.users.set(response.items ?? []);
        this.totalCount.set(response.totalCount ?? 0);

        const roleMap: Record<string, UserRole> = {};

        for (const user of this.users()) {
          roleMap[user.id] = user.role;
        }

        this.selectedRoles.set(roleMap);
        this.loading.set(false);
      },

      error: error => {

        this.errorMessage.set(
          error.error?.message ??
          'Unable to load users.'
        );

        this.loading.set(false);
      }
    });
  }

  applyFilters(): void {
    this.page.set(1);
    this.successMessage.set('');
    this.loadUsers();
  }

  changeRole(
    userId: string,
    role: UserRole
  ): void {

    this.selectedRoles.update(current => ({
      ...current,
      [userId]: role
    }));
  }

  saveRole(user: AdminUser): void {

    const role = this.selectedRoles()[user.id];

    if (!role || role === user.role) {
      return;
    }

    if (!confirm(
      `Change ${user.email} from ${user.role} to ${role}?`
    )) {
      return;
    }

    this.savingUserId.set(user.id);
    this.errorMessage.set('');
    this.successMessage.set('');

    this.adminUsersService.updateRole(
      user.id,
      role
    ).subscribe({

      next: response => {

        this.users.update(users =>
          users.map(item =>
            item.id === user.id
              ? response.user
              : item
          )
        );

        this.successMessage.set(response.message);
        this.savingUserId.set('');

        this.loadUsers();
      },

      error: error => {

        this.errorMessage.set(
          error.error?.message ??
          'Unable to update user role.'
        );

        this.savingUserId.set('');
      }
    });
  }

  previousPage(): void {

    if (this.page() > 1) {
      this.page.update(value => value - 1);
      this.loadUsers();
    }
  }

  nextPage(): void {

    if (this.page() < this.totalPages()) {
      this.page.update(value => value + 1);
      this.loadUsers();
    }
  }

  isRoleProtected(user: AdminUser): boolean {
    return !user.isActive ||
      user.role === 'Admin' ||
      user.role === 'Seller';
  }

  getInitial(name: string): string {
    return name?.trim().charAt(0).toUpperCase() || 'U';
  }
}
