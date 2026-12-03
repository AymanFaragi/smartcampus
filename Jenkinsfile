pipeline {
    agent any

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build') {
            steps {
                sh 'mvn -B clean package -DskipTests'
            }
        }

        stage('Test') {
            steps {
                sh 'mvn -B verify'
            }
            post {
                always {
                    junit allowEmptyResults: true, testResults: '**/target/surefire-reports/*.xml'
                }
            }
        }

        stage('Frontend') {
            steps {
                dir('frontend') {
                    sh 'npm ci --no-audit --no-fund'
                    sh 'npx ng test --watch=false'
                    sh 'npx ng build'
                }
            }
        }
    }

    post {
        success {
            archiveArtifacts artifacts: '*-service/target/*.jar, api-gateway/target/*.jar', fingerprint: true
        }
    }
}
