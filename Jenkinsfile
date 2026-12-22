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

        stage('Terraform') {
            environment {
                TF_VERSION = '1.17.3'
            }
            steps {
                // Installe Terraform au premier passage si l'agent ne l'a pas
                sh '''
                    tf_dir="$HOME/.terraform-bin/$TF_VERSION"
                    if [ ! -x "$tf_dir/terraform" ]; then
                        zip="terraform_${TF_VERSION}_linux_amd64.zip"
                        url="https://releases.hashicorp.com/terraform/$TF_VERSION"
                        curl -fsSLO "$url/$zip"
                        curl -fsSL "$url/terraform_${TF_VERSION}_SHA256SUMS" | grep " $zip$" | sha256sum -c -
                        mkdir -p "$tf_dir"
                        unzip -oq "$zip" terraform -d "$tf_dir"
                        rm "$zip"
                    fi
                '''
                dir('infra/terraform') {
                    sh '''
                        PATH="$HOME/.terraform-bin/$TF_VERSION:$PATH"
                        terraform fmt -check -diff -recursive
                        terraform init -backend=false -input=false -no-color
                        terraform validate -no-color
                    '''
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
