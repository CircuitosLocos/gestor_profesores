from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from datetime import datetime
import re

app = Flask(__name__)
CORS(app)

# Configuración de base de datos
app.config['SQLALCHEMY_DATABASE_URI'] = 'mysql+pymysql://root@127.0.0.1:3306/proyecto_calificaciones'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

# ============== MODELOS ==============

class Grupo(db.Model):
    __tablename__ = 'grupos'
    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(100), nullable=False)
    num_parciales = db.Column(db.Integer, nullable=False, default=3)
    periodo = db.Column(db.String(20), default='2025-1')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relaciones
    alumnos = db.relationship('Alumno', backref='grupo', lazy=True, cascade='all, delete-orphan')
    asistencias = db.relationship('Asistencia', backref='grupo', lazy=True, cascade='all, delete-orphan')
    calificaciones = db.relationship('Calificacion', backref='grupo', lazy=True, cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'nombre': self.nombre,
            'num_parciales': self.num_parciales,
            'periodo': self.periodo,
            'total_alumnos': len(self.alumnos)
        }


class Alumno(db.Model):
    __tablename__ = 'alumnos'
    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(100), nullable=False)
    numero_control = db.Column(db.String(20), unique=True, nullable=False)
    grupo_id = db.Column(db.Integer, db.ForeignKey('grupos.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relaciones
    asistencias = db.relationship('Asistencia', backref='alumno', lazy=True, cascade='all, delete-orphan')
    calificaciones = db.relationship('Calificacion', backref='alumno', lazy=True, cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'nombre': self.nombre,
            'numero_control': self.numero_control,
            'grupo_id': self.grupo_id
        }


class Asistencia(db.Model):
    __tablename__ = 'asistencias'
    id = db.Column(db.Integer, primary_key=True)
    alumno_id = db.Column(db.Integer, db.ForeignKey('alumnos.id'), nullable=False)
    grupo_id = db.Column(db.Integer, db.ForeignKey('grupos.id'), nullable=False)
    fecha = db.Column(db.Date, nullable=False)
    estado = db.Column(db.String(20), nullable=False)  # Presente, Ausente, Retardo, Justificado
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'alumno_id': self.alumno_id,
            'grupo_id': self.grupo_id,
            'fecha': self.fecha.isoformat() if self.fecha else None,
            'estado': self.estado
        }


class Calificacion(db.Model):
    __tablename__ = 'calificaciones'
    id = db.Column(db.Integer, primary_key=True)
    alumno_id = db.Column(db.Integer, db.ForeignKey('alumnos.id'), nullable=False)
    grupo_id = db.Column(db.Integer, db.ForeignKey('grupos.id'), nullable=False)
    parcial = db.Column(db.Integer, nullable=False)  # 1, 2, 3, etc.
    calificacion = db.Column(db.Float, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'alumno_id': self.alumno_id,
            'grupo_id': self.grupo_id,
            'parcial': self.parcial,
            'calificacion': self.calificacion
        }


# ============== ENDPOINTS GRUPOS ==============

@app.route('/api/grupos', methods=['GET'])
def listar_grupos():
    try:
        grupos = Grupo.query.all()
        return jsonify([g.to_dict() for g in grupos]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/grupos', methods=['POST'])
def crear_grupo():
    try:
        datos = request.json
        nombre = datos.get('nombre', '').strip()
        num_parciales = datos.get('num_parciales', 3)
        
        if not nombre:
            return jsonify({'error': 'El nombre del grupo es requerido'}), 400
        
        if num_parciales < 1 or num_parciales > 10:
            return jsonify({'error': 'Número de parciales debe estar entre 1 y 10'}), 400
        
        grupo = Grupo(nombre=nombre, num_parciales=num_parciales)
        db.session.add(grupo)
        db.session.commit()
        
        return jsonify(grupo.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/api/grupos/<int:id>', methods=['DELETE'])
def eliminar_grupo(id):
    try:
        grupo = Grupo.query.get(id)
        if not grupo:
            return jsonify({'error': 'Grupo no encontrado'}), 404
        
        db.session.delete(grupo)
        db.session.commit()
        
        return jsonify({'mensaje': 'Grupo eliminado'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


# ============== ENDPOINTS ALUMNOS ==============

@app.route('/api/grupos/<int:grupo_id>/alumnos', methods=['GET'])
def listar_alumnos_grupo(grupo_id):
    try:
        grupo = Grupo.query.get(grupo_id)
        if not grupo:
            return jsonify({'error': 'Grupo no encontrado'}), 404
        
        alumnos = Alumno.query.filter_by(grupo_id=grupo_id).all()
        return jsonify([a.to_dict() for a in alumnos]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/grupos/<int:grupo_id>/alumnos', methods=['POST'])
def agregar_alumno(grupo_id):
    try:
        grupo = Grupo.query.get(grupo_id)
        if not grupo:
            return jsonify({'error': 'Grupo no encontrado'}), 404
        
        datos = request.json
        nombre = datos.get('nombre', '').strip()
        numero_control = datos.get('numero_control', '').strip().upper()
        
        if not nombre:
            return jsonify({'error': 'El nombre es requerido'}), 400
        
        if not numero_control:
            return jsonify({'error': 'El número de control es requerido'}), 400
        
        # Validar formato IS + 8 dígitos
        if not re.match(r'^IS\d{8}$', numero_control):
            return jsonify({'error': 'Formato inválido. Debe ser IS seguido de 8 dígitos (ej: IS12345678)'}), 400
        
        # Verificar que no exista
        existe = Alumno.query.filter_by(numero_control=numero_control).first()
        if existe:
            return jsonify({'error': f'El número de control {numero_control} ya existe'}), 400
        
        alumno = Alumno(nombre=nombre, numero_control=numero_control, grupo_id=grupo_id)
        db.session.add(alumno)
        db.session.commit()
        
        return jsonify(alumno.to_dict()), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/api/alumnos/<int:id>', methods=['DELETE'])
def eliminar_alumno(id):
    try:
        alumno = Alumno.query.get(id)
        if not alumno:
            return jsonify({'error': 'Alumno no encontrado'}), 404
        
        db.session.delete(alumno)
        db.session.commit()
        
        return jsonify({'mensaje': 'Alumno eliminado'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


# ============== ENDPOINTS ASISTENCIA ==============

@app.route('/api/grupos/<int:grupo_id>/asistencia', methods=['GET', 'POST'])
def manejar_asistencia(grupo_id):
    if request.method == 'GET':
        try:
            grupo = Grupo.query.get(grupo_id)
            if not grupo:
                return jsonify({'error': 'Grupo no encontrado'}), 404
            
            # Obtener todas las asistencias de los alumnos del grupo
            alumnos = Alumno.query.filter_by(grupo_id=grupo_id).all()
            alumno_ids = [a.id for a in alumnos]
            
            asistencias = Asistencia.query.filter(Asistencia.alumno_id.in_(alumno_ids)).all()
            
            resultado = [{
                'id': a.id,
                'alumno_id': a.alumno_id,
                'fecha': a.fecha.strftime('%Y-%m-%d'),
                'estado': a.estado
            } for a in asistencias]
            
            return jsonify(resultado), 200
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    # POST
    try:
        grupo = Grupo.query.get(grupo_id)
        if not grupo:
            return jsonify({'error': 'Grupo no encontrado'}), 404
        
        datos = request.json
        fecha_str = datos.get('fecha')
        asistencias_data = datos.get('asistencias', [])
        
        if not fecha_str:
            return jsonify({'error': 'La fecha es requerida'}), 400
        
        fecha = datetime.strptime(fecha_str, '%Y-%m-%d').date()
        
        registros_guardados = 0
        for item in asistencias_data:
            alumno_id = item.get('alumno_id')
            estado = item.get('estado')
            
            if not alumno_id or not estado:
                continue
            
            # Verificar si ya existe asistencia para esa fecha
            asistencia_existente = Asistencia.query.filter_by(
                alumno_id=alumno_id,
                grupo_id=grupo_id,
                fecha=fecha
            ).first()
            
            if asistencia_existente:
                # Actualizar
                asistencia_existente.estado = estado
            else:
                # Crear nueva
                asistencia = Asistencia(
                    alumno_id=alumno_id,
                    grupo_id=grupo_id,
                    fecha=fecha,
                    estado=estado
                )
                db.session.add(asistencia)
            
            registros_guardados += 1
        
        db.session.commit()
        
        return jsonify({
            'mensaje': f'{registros_guardados} asistencia(s) guardada(s)',
            'total': registros_guardados
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/api/grupos/<int:grupo_id>/asistencia/resumen', methods=['GET'])
def resumen_asistencia(grupo_id):
    try:
        grupo = Grupo.query.get(grupo_id)
        if not grupo:
            return jsonify({'error': 'Grupo no encontrado'}), 404
        
        alumnos = Alumno.query.filter_by(grupo_id=grupo_id).all()
        resultado = []
        
        for alumno in alumnos:
            asistencias = Asistencia.query.filter_by(alumno_id=alumno.id).all()
            total = len(asistencias)
            presentes = len([a for a in asistencias if a.estado == 'Presente'])
            ausentes = len([a for a in asistencias if a.estado == 'Ausente'])
            retardos = len([a for a in asistencias if a.estado == 'Retardo'])
            justificados = len([a for a in asistencias if a.estado == 'Justificado'])
            
            porcentaje = round((presentes / total * 100), 1) if total > 0 else 0
            
            resultado.append({
                'alumno_id': alumno.id,
                'nombre': alumno.nombre,
                'numero_control': alumno.numero_control,
                'total': total,
                'presentes': presentes,
                'ausentes': ausentes,
                'retardos': retardos,
                'justificados': justificados,
                'porcentaje': porcentaje
            })
        
        return jsonify(resultado), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ============== ENDPOINTS CALIFICACIONES ==============

@app.route('/api/grupos/<int:grupo_id>/calificaciones', methods=['POST'])
def guardar_calificacion(grupo_id):
    try:
        grupo = Grupo.query.get(grupo_id)
        if not grupo:
            return jsonify({'error': 'Grupo no encontrado'}), 404
        
        datos = request.json
        alumno_id = datos.get('alumno_id')
        parcial = datos.get('parcial')
        calificacion = datos.get('calificacion')
        
        if not alumno_id or parcial is None or calificacion is None:
            return jsonify({'error': 'Datos incompletos'}), 400
        
        if parcial < 1 or parcial > grupo.num_parciales:
            return jsonify({'error': f'Parcial inválido. Debe estar entre 1 y {grupo.num_parciales}'}), 400
        
        if calificacion < 0 or calificacion > 100:
            return jsonify({'error': 'Calificación debe estar entre 0 y 100'}), 400
        
        # Buscar si ya existe
        cal_existente = Calificacion.query.filter_by(
            alumno_id=alumno_id,
            grupo_id=grupo_id,
            parcial=parcial
        ).first()
        
        if cal_existente:
            cal_existente.calificacion = calificacion
        else:
            cal = Calificacion(
                alumno_id=alumno_id,
                grupo_id=grupo_id,
                parcial=parcial,
                calificacion=calificacion
            )
            db.session.add(cal)
        
        db.session.commit()
        
        return jsonify({'mensaje': 'Calificación guardada'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/api/grupos/<int:grupo_id>/calificaciones', methods=['GET'])
def obtener_calificaciones(grupo_id):
    try:
        grupo = Grupo.query.get(grupo_id)
        if not grupo:
            return jsonify({'error': 'Grupo no encontrado'}), 404
        
        alumnos = Alumno.query.filter_by(grupo_id=grupo_id).all()
        resultado = []
        
        for alumno in alumnos:
            calificaciones = Calificacion.query.filter_by(
                alumno_id=alumno.id,
                grupo_id=grupo_id
            ).order_by(Calificacion.parcial).all()
            
            parciales = {}
            for cal in calificaciones:
                parciales[f'parcial{cal.parcial}'] = cal.calificacion
            
            # Calcular promedio
            if calificaciones:
                promedio = round(sum([c.calificacion for c in calificaciones]) / len(calificaciones), 1)
            else:
                promedio = 0
            
            resultado.append({
                'alumno_id': alumno.id,
                'nombre': alumno.nombre,
                'numero_control': alumno.numero_control,
                'parciales': parciales,
                'promedio': promedio
            })
        
        return jsonify(resultado), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ============== INICIALIZAR ==============

if __name__ == '__main__':
    with app.app_context():
        print("[INFO] Iniciando servidor...")
        db.create_all()
        print("[INFO] Tablas verificadas/creadas")
    
    app.run(debug=True, host='127.0.0.1', port=5000)
