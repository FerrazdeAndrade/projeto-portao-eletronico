from datetime import datetime
from flask import Flask, jsonify, render_template, request
import psycopg2

app = Flask(__name__)

# Configurações de conexão com o seu PostgreSQL (PgAdmin)
DB_CONFIG = {
    "dbname": "db_portao",
    "user": "postgres",
    "password": "Ead@0219702812",
    "host": "localhost",
    "port": "5432",
}


def obter_conexao():
  return psycopg2.connect(**DB_CONFIG)


@app.route("/")
def index():
  return render_template("index.html")


@app.route("/api/portao/<acao>", methods=["POST"])
def acionar_portao(acao):
  tipo = acao
  texto = "▲ Abertura" if acao == "abrir" else "▼ Fechamento"
  data_hora = datetime.now().strftime("%d/%m/%Y %H:%M:%S")

  try:
    conexao = obter_conexao()
    cursor = conexao.cursor()

    # Grava diretamente no PostgreSQL (db_portao)
    cursor.execute(
        "INSERT INTO acionamentos (tipo, texto, data_hora) VALUES (%s, %s, %s);",
        (tipo, texto, data_hora),
    )
    conexao.commit()

    # Busca o total atualizado de registros na tabela
    cursor.execute("SELECT COUNT(*) FROM acionamentos;")
    total = cursor.fetchone()[0]

    cursor.close()
    conexao.close()

    print(
        f"✅ [PostgreSQL] Comando '{tipo.upper()}' gravado com sucesso! Total no"
        f" BD: {total}"
    )
    return jsonify({"status": "sucesso", "total_acionamentos": total})

  except Exception as e:
    print(f"❌ Erro ao gravar no PostgreSQL: {e}")
    return jsonify({"status": "erro", "mensagem": str(e)}), 500


@app.route("/api/status", methods=["GET"])
def status_sistema():
  try:
    conexao = obter_conexao()
    cursor = conexao.cursor()
    cursor.execute("SELECT COUNT(*) FROM acionamentos;")
    total = cursor.fetchone()[0]
    cursor.close()
    conexao.close()
    return jsonify({"total_acionamentos": total})
  except Exception as e:
    print(f"❌ Erro ao buscar status: {e}")
    return jsonify({"total_acionamentos": 0})


@app.route("/api/reset", methods=["POST"])
def resetar_banco():
  try:
    conexao = obter_conexao()
    cursor = conexao.cursor()
    cursor.execute("DELETE FROM acionamentos;")
    conexao.commit()
    cursor.close()
    conexao.close()
    return jsonify({"status": "sucesso"})
  except Exception as e:
    return jsonify({"status": "erro", "mensagem": str(e)}), 500


if __name__ == "__main__":
  app.run(debug=True, port=5000)