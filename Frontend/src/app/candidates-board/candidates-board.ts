import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CandidateService } from '../services/candidate';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NotificationService } from '../services/notification';
import { apiErrorMessage } from '../services/api-error';
import { AuthService } from '../services/auth';

@Component({
  selector: 'app-candidates-board',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './candidates-board.html',
  styleUrls: ['./candidates-board.css']
})
export class CandidatesBoardComponent implements OnInit {
  candidates: any[] = [];
  isLoading = true;
  errorMessage = '';
  
  isModalOpen = false;
  selectedCandidate: any = null;
  
  isManager = false;

  constructor(
    private candidateService: CandidateService,
    private cdr: ChangeDetectorRef,
    private authService: AuthService,
    private translate: TranslateService,
    private notify: NotificationService
  ) {}

  ngOnInit(): void {
    this.isManager = this.authService.isManagerOrOwner();
    this.loadCandidates();
  }


  loadCandidates() {
    this.candidateService.getAllCandidates().subscribe({
      next: (data) => {
        this.candidates = data;
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage = apiErrorMessage(err, this.translate, 'CANDIDATES_BOARD.ERROR_LOAD');
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  openRecommendation(candidate: any) {
    this.selectedCandidate = candidate;
    this.isModalOpen = true;
  }

  closeModal() {
    this.isModalOpen = false;
    this.selectedCandidate = null;
  }

  deleteCandidate(id: number, event: Event) {
    event.stopPropagation();
    if (confirm(this.translate.instant('CANDIDATES_BOARD.DELETE_CONFIRM'))) {
      this.candidateService.deleteCandidate(id).subscribe({
        next: () => {
          this.candidates = this.candidates.filter(c => c.id !== id);
          this.notify.showSuccess(this.translate.instant('NOTIFICATIONS.CANDIDATE_DELETED'));
          this.cdr.detectChanges();
        },
        error: (err: HttpErrorResponse) => {
          this.notify.showError(apiErrorMessage(err, this.translate, 'CANDIDATES_BOARD.DELETE_ERR'));
        }
      });
    }
  }

  getScoreClass(score: number): string {
    if (score >= 80) return 'score-high';
    if (score >= 50) return 'score-med';
    return 'score-low';
  }
}