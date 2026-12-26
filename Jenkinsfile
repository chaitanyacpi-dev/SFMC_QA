// CI for the Playwright suite in 07_Automation. Setup and use: jenkins/README.md
// QA_PROJECT_DIR is a Jenkins global variable (set by jenkins/setup.groovy): the main project folder,
// whose .env and saved Salesforce session are used in place. They are never copied into the workspace.
pipeline {
  agent any
  parameters {
    choice(name: 'SUITE', choices: ['auto', 'none', 'smoke', 'regression'],
      description: 'Salesforce tests to run. auto = smoke, only if 07_Automation or the Jenkinsfile changed. none = offline unit tests only.')
  }
  triggers { pollSCM('H/5 * * * *') }
  options {
    disableConcurrentBuilds() // one org, one user: never two runs at once
    timeout(time: 3, unit: 'HOURS')
    buildDiscarder(logRotator(numToKeepStr: '30', artifactNumToKeepStr: '15'))
  }
  environment {
    CI = 'true'
    QA_ENV_FILE = "${env.QA_PROJECT_DIR}\\.env"
    SF_STORAGE_STATE = "${env.QA_PROJECT_DIR}\\07_Automation\\.auth\\state.json"
  }
  stages {
    stage('Install') {
      steps {
        dir('07_Automation') {
          // Results of the previous build; the workspace itself is reused.
          bat 'if exist ci-results rmdir /s /q ci-results'
          bat 'if exist playwright-report rmdir /s /q playwright-report'
          bat 'if exist ..\\06_Reports\\history rmdir /s /q ..\\06_Reports\\history'
          bat 'del /q ..\\05_Execution\\results\\autorun_ci-*.json 2>nul & exit /b 0'
          bat 'npm.cmd ci --no-audit --no-fund'
          bat 'npx.cmd playwright install chromium'
        }
      }
    }
    stage('Unit tests') {
      environment { PLAYWRIGHT_JUNIT_OUTPUT_FILE = 'ci-results/unit.xml' }
      steps {
        dir('07_Automation') { bat 'npm.cmd run test:unit -- --reporter=list,junit' }
      }
    }
    stage('Smoke') {
      when {
        anyOf {
          expression { params.SUITE == 'smoke' }
          allOf {
            expression { params.SUITE == 'auto' }
            anyOf { changeset '07_Automation/**'; changeset 'Jenkinsfile' }
          }
        }
      }
      steps { script { recordRun('--label=ci-smoke --grep @smoke') } }
    }
    stage('Regression') {
      when { expression { params.SUITE == 'regression' } }
      steps { script { recordRun('--label=ci-regression --project=ui') } }
    }
  }
  post {
    always {
      junit testResults: '07_Automation/ci-results/*.xml', allowEmptyResults: true
      archiveArtifacts allowEmptyArchive: true,
        artifacts: '07_Automation/playwright-report/**, 06_Reports/history/**, 05_Execution/results/autorun_ci-*.json'
    }
  }
}

// record.js exit codes: 0 = passed, 2 = tests passed but the report was not published, other = failed.
def recordRun(String args) {
  dir('07_Automation') {
    int code = bat(returnStatus: true, script: "node record.js ${args}")
    if (code == 2) unstable('Tests passed, but the execution report was not published.')
    else if (code != 0) error("Playwright run failed (exit code ${code}).")
  }
}
