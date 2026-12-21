import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CandidateService } from '../services/candidate';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage } from '../services/api-error';

@Component({
  selector: 'app-resume-analyzer',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './resume-analyzer.html',
  styleUrls: ['./resume-analyzer.css']
})
export class ResumeAnalyzerComponent {
  isAnalyzing = false;
  candidateResult: any = null;
  errorMessage = '';

  constructor(
    private candidateService: CandidateService,
    private cdr: ChangeDetectorRef,
    private translate: TranslateService
  ) {}

  onFileSelected(event: any) {
    const file = event.target.files[0];
    this.handleFile(file);
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    const file = event.dataTransfer?.files[0];
    this.handleFile(file);
  }

  handleFile(file: File | undefined) {
    if (!file || (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf'))) {
      this.errorMessage = this.translate.instant('AI_ANALYZER.ERROR_PDF');
    } else if (file.size > 5 * 1024 * 1024) {
      this.errorMessage = this.translate.instant('AI_ANALYZER.ERROR_SIZE');
    } else {
      this.errorMessage = '';
      this.startAnalysis(file);
      return;
    }
    this.cdr.detectChanges();
  }

  startAnalysis(file: File) {
    this.isAnalyzing = true;
    this.candidateResult = null;
    this.cdr.detectChanges();

    this.candidateService.uploadAndAnalyze(file).subscribe({
      next: (res) => {
        this.candidateResult = res;
        this.isAnalyzing = false;
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage = apiErrorMessage(err, this.translate, 'AI_ANALYZER.ERROR_GENERAL');
        this.isAnalyzing = false;
        this.cdr.detectChanges();
      }
    });
  }

  resetAnalyzer() {
    this.isAnalyzing = false;
    this.candidateResult = null;
    this.errorMessage = '';
    this.cdr.detectChanges();
  }
}